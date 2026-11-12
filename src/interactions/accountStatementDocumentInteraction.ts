import type { FinTSConfig } from '../config.js';
import type { Message } from '../message.js';
import type { Segment } from '../segment.js';
import { HIEKA, type HIEKASegment } from '../segments/HIEKA.js';
import { HIEKP, type HIEKPSegment } from '../segments/HIEKP.js';
import { HKEKA, type HKEKASegment, type StatementFormat } from '../segments/HKEKA.js';
import { HKEKP, type HKEKPSegment } from '../segments/HKEKP.js';
import { type ClientResponse, CustomerOrderInteraction } from './customerInteraction.js';

export interface StatementDocument {
	/** 1 = MT940, 2 = ISO 8583, 3 = PDF */
	format: StatementFormat;
	/** The document bytes */
	data: Uint8Array;
	period?: { from: Date; to: Date };
	/** Present when the bank wants the statement acknowledged (HKQTG); not sent by this client */
	receiptCode?: string;
}

export interface StatementDocumentResponse extends ClientResponse {
	documents: StatementDocument[];
}

export interface StatementDocumentRequest {
	/** Statement number within the year; omit both number and year for the statements not yet collected */
	statementNumber?: number;
	statementYear?: number;
	/** HKEKA only; default 3 (PDF) */
	format?: StatementFormat;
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
			return;
		}
		for (const s of response.findAllSegments<HIEKASegment>(HIEKA.Id)) {
			clientResponse.documents.push({
				format: s.format as StatementFormat,
				data: s.format === 3 ? statementPdfBytes(s.document) : toBytes(s.document),
				period: s.period,
				receiptCode: s.receiptCode || undefined,
			});
		}
	}
}
