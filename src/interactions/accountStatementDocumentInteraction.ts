import type { FinTSConfig } from '../config.js';
import type { Message } from '../message.js';
import type { Segment } from '../segment.js';
import { HIEKA, type HIEKASegment } from '../segments/HIEKA.js';
import { HIEKP, type HIEKPSegment } from '../segments/HIEKP.js';
import { HKEKA, type HKEKASegment, type StatementFormat } from '../segments/HKEKA.js';
import type { HIEKASParameter } from '../segments/HIEKAS.js';
import type { HIEKPSParameter } from '../segments/HIEKPS.js';
import { HKEKP, type HKEKPSegment } from '../segments/HKEKP.js';
import { HKQTG } from '../segments/HKQTG.js';
import type { ClientResponse } from './customerInteraction.js';
import { CustomerOrderInteraction } from './customerInteraction.js';
import { StatementReceiptInteraction } from './statementReceiptInteraction.js';

export interface StatementDocument {
	/** 1 = MT940, 2 = ISO 8583, 3 = PDF */
	format: StatementFormat;
	/** The document bytes */
	data: Uint8Array;
	period?: { from: Date; to: Date };
	/** Present when the bank wants the statement acknowledged (HKQTG); see `acknowledge` */
	receiptCode?: string;
}

export interface StatementDocumentResponse extends ClientResponse {
	documents: StatementDocument[];
	/**
	 * The receipt (HKQTG) sent after the documents, when the request asked to acknowledge and the
	 * bank wants one: whether the bank took it, and its answers. Absent when none was sent.
	 */
	receipt?: { success: boolean; bankAnswers: ClientResponse['bankAnswers'] };
}

export interface StatementDocumentRequest {
	/** Statement number within the year; omit both number and year for the statements not yet collected */
	statementNumber?: number;
	statementYear?: number;
	/** HKEKA only; default 3 (PDF) */
	format?: StatementFormat;
	/**
	 * Confirm to the bank, in the same dialog, that the documents arrived (HKQTG), when the bank
	 * wants it: it sent a receipt code, or its parameters say "Quittierung benötigt". Default false:
	 * a receipt tells the bank the statement counts as delivered.
	 */
	acknowledge?: boolean;
}

function toBytes(latin1: string): Uint8Array {
	const bytes = new Uint8Array(latin1.length);
	for (let i = 0; i < latin1.length; i++) bytes[i] = latin1.charCodeAt(i) & 0xff;
	return bytes;
}

/**
 * Some banks (Berliner Sparkasse, verified 2026-11-12) send the PDF base64-encoded inside
 * the binary element. A raw PDF starts with "%PDF"; its base64 form starts with "JVBER".
 */
export function statementPdfBytes(latin1: string): Uint8Array {
	const trimmed = latin1.trimStart();
	if (trimmed.startsWith('JVBER')) {
		return new Uint8Array(Buffer.from(trimmed, 'base64'));
	}
	return toBytes(latin1);
}

/**
 * Fetches account statement documents (Kontoauszüge): HKEKP (PDF) or HKEKA (electronic statement).
 */
export class AccountStatementDocumentInteraction extends CustomerOrderInteraction {
	constructor(
		public accountNumber: string,
		public request: StatementDocumentRequest = {},
		usePdfSegment = true,
	) {
		super(usePdfSegment ? HKEKP.Id : HKEKA.Id, usePdfSegment ? HIEKP.Id : HIEKA.Id);
	}

	createSegments(init: FinTSConfig): Segment[] {
		const bankAccount = init.getBankAccount(this.accountNumber);
		// A UPD that lists the account's transactions and leaves this one out is a refusal;
		// a UPD with no per-account list leaves the decision to the bank.
		if (
			bankAccount.allowedTransactions?.length &&
			!init.isAccountTransactionSupported(this.accountNumber, this.segId)
		) {
			throw Error(
				`Account ${this.accountNumber} does not support business transaction '${this.segId}'`,
			);
		}
		const version = init.getMaxSupportedTransactionVersion(this.segId);
		if (!version) {
			throw Error(`The bank does not support business transaction '${this.segId}'`);
		}
		const { statementNumber, statementYear } = this.request;

		if (this.segId === HKEKP.Id) {
			const hkekp: HKEKPSegment = {
				header: { segId: HKEKP.Id, segNr: 0, version },
				account: {
					iban: bankAccount.iban,
					bic: bankAccount.bic,
					accountNumber: bankAccount.accountNumber,
					subAccountId: bankAccount.subAccountId,
					bank: bankAccount.bank,
				},
				statementNumber,
				statementYear,
			};
			return [hkekp];
		}

		const hkeka: HKEKASegment = {
			header: { segId: HKEKA.Id, segNr: 0, version },
			account: {
				accountNumber: bankAccount.accountNumber,
				subAccountId: bankAccount.subAccountId,
				bank: bankAccount.bank,
			},
			format: this.request.format ?? 3,
			statementNumber,
			statementYear,
		};
		return [hkeka];
	}

	handleResponse(response: Message, clientResponse: StatementDocumentResponse) {
		clientResponse.documents = [];
		if (this.segId === HKEKP.Id) {
			for (const s of response.findAllSegments<HIEKPSegment>(HIEKP.Id)) {
				clientResponse.documents.push({
					format: 3,
					data: statementPdfBytes(s.document),
					receiptCode: s.receiptCode || undefined,
				});
			}
		} else {
			for (const s of response.findAllSegments<HIEKASegment>(HIEKA.Id)) {
				clientResponse.documents.push({
					format: s.format as StatementFormat,
					data: s.format === 3 ? statementPdfBytes(s.document) : toBytes(s.document),
					period: s.period,
					receiptCode: s.receiptCode || undefined,
				});
			}
		}
		this.queueReceipt(clientResponse.documents);
	}

	/**
	 * The receipt refers to the bank's immediately preceding answer (C.9.4), so it is queued as the
	 * next order of this dialog, only when asked for and only when the bank wants one.
	 */
	private queueReceipt(documents: StatementDocument[]) {
		if (!this.request.acknowledge || documents.length === 0 || !this.dialog) return;
		const config = this.dialog.config;
		if (!config.isTransactionSupported(HKQTG.Id)) return;
		const params = config.getTransactionParameters<HIEKPSParameter | HIEKASParameter>(this.segId);
		const codes = documents.map((d) => d.receiptCode).filter((c): c is string => !!c);
		if (codes.length === 0 && !params?.receiptRequired) return;
		this.dialog.addCustomerInteraction(new StatementReceiptInteraction(codes), true);
	}
}
