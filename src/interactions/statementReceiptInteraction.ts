import type { FinTSConfig } from '../config.js';
import type { Message } from '../message.js';
import type { Segment } from '../segment.js';
import { HKQTG, type HKQTGSegment } from '../segments/HKQTG.js';
import { type ClientResponse, CustomerOrderInteraction } from './customerInteraction.js';

/**
 * Acknowledges the bank's immediately preceding answer in this dialog (HKQTG, Empfangsquittung),
 * once per receipt code the bank sent with it, or once without a code when it sent none.
 * Queued by AccountStatementDocumentInteraction right after the statements arrived.
 */
export class StatementReceiptInteraction extends CustomerOrderInteraction {
	constructor(public receiptCodes: string[]) {
		super(HKQTG.Id, HKQTG.Id);
	}

	createSegments(init: FinTSConfig): Segment[] {
		const version = init.getMaxSupportedTransactionVersion(HKQTG.Id);
		if (!version) {
			throw Error(`The bank does not support business transaction '${HKQTG.Id}'`);
		}
		const codes = this.receiptCodes.length > 0 ? this.receiptCodes : [undefined];
		return codes.map(
			(receiptCode): HKQTGSegment => ({
				header: { segId: HKQTG.Id, segNr: 0, version },
				receiptCode,
			}),
		);
	}

	handleResponse(_response: Message, _clientResponse: ClientResponse) {
		// The bank answers with return codes only (0020 "Empfangsquittung erhalten").
	}
}
