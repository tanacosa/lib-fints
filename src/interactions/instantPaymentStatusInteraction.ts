import type { AccountRef } from '../bankAccount.js';
import { InstantPaymentStatus } from '../codes.js';
import type { FinTSConfig } from '../config.js';
import type { Message } from '../message.js';
import type { Segment } from '../segment.js';
import { HIIPS, type HIIPSSegment } from '../segments/HIIPS.js';
import type { HISPASParameter } from '../segments/HISPAS.js';
import { HKIPS, type HKIPSSegment } from '../segments/HKIPS.js';
import { HKSPA } from '../segments/HKSPA.js';
import { type ClientResponse, CustomerOrderInteraction } from './customerInteraction.js';

export interface InstantPaymentStatusResult {
	orderId: string;
	/** Status SEPA-Auftrag as the bank reported it; absent when the bank sent none */
	status?: InstantPaymentStatus;
	/** The money is with the payee (status 7) */
	executed: boolean;
	/** The transfer will not be executed (status 2, 6, 8 or 9) */
	rejected: boolean;
}

export interface InstantPaymentStatusResponse extends ClientResponse {
	instantPayment?: InstantPaymentStatusResult;
	/** The bank asked to query again later (code 3045): settlement is still under way */
	askAgain?: boolean;
}

const REJECTED = new Set<number>([
	InstantPaymentStatus.RejectedByFirstAgent,
	InstantPaymentStatus.Failed,
	InstantPaymentStatus.RejectedByPayerBank,
	InstantPaymentStatus.RejectedByPayeeBank,
]);

/** The pain.001 formats the bank lists in HISPAS, which HKIPS names as the ones this client reads. */
function painCreditTransferFormats(config: FinTSConfig): string[] {
	const formats =
		config.getTransactionParameters<HISPASParameter>(HKSPA.Id)?.supportedSepaFormats ?? [];
	const pain001 = formats.filter((f) => f.includes('pain.001'));
	return pain001.length > 0 ? pain001 : ['urn:iso:std:iso:20022:tech:xsd:pain.001.001.09'];
}

/**
 * Asks the status of an earlier SEPA instant credit transfer (HKIPS → HIIPS), by the order id
 * the bank returned in HIIPZ.
 */
export class InstantPaymentStatusInteraction extends CustomerOrderInteraction {
	constructor(
		public accountNumber: AccountRef,
		public orderId: string,
	) {
		super(HKIPS.Id, HIIPS.Id);
	}

	createSegments(init: FinTSConfig): Segment[] {
		const version = init.getMaxSupportedTransactionVersion(HKIPS.Id);
		if (!version) {
			throw Error(`The bank does not support business transaction '${HKIPS.Id}'`);
		}
		const bankAccount = init.getBankAccount(this.accountNumber);
		const hkips: HKIPSSegment = {
			header: { segId: HKIPS.Id, segNr: 0, version },
			account: {
				iban: bankAccount.iban,
				bic: bankAccount.bic,
				accountNumber: bankAccount.accountNumber,
				subAccountId: bankAccount.subAccountId,
				bank: bankAccount.bank,
			},
			supportedPainMessages: painCreditTransferFormats(init),
			orderId: this.orderId,
		};
		return [hkips];
	}

	handleResponse(response: Message, clientResponse: InstantPaymentStatusResponse) {
		clientResponse.askAgain = response.hasReturnCode(3045);
		const hiips = response.findSegment<HIIPSSegment>(HIIPS.Id);
		if (!hiips) return;
		const status = hiips.status as InstantPaymentStatus | undefined;
		clientResponse.instantPayment = {
			orderId: hiips.orderId,
			status,
			executed: status === InstantPaymentStatus.Executed,
			rejected: status !== undefined && REJECTED.has(status),
		};
	}
}
