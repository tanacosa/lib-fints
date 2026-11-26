import { AlphaNumeric } from '../dataElements/AlphaNumeric.js';
import { Numeric } from '../dataElements/Numeric.js';
import type { Segment } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

export type HIIPZSegment = Segment & {
	/** Auftragsidentifikation: the bank's id of the order, to ask HKIPS about it later */
	orderId: string;
	/** SEPA-C-Code (v2: 3 = delete, 4 = recall) */
	cCode?: number;
	/** Status SEPA-Auftrag, see `InstantPaymentStatus` */
	status?: number;
};

/**
 * SEPA instant credit transfer response (SEPA-Instant Payment Zahlung rückmelden), answer to HKIPZ.
 * Carries the order id for a later HKIPS status query (bank code 3045 asks for one).
 *
 * See C.10.2.9.1 in the FinTS 3.0 Geschäftsvorfälle specification (2022-04-15).
 */
export class HIIPZ extends SegmentDefinition {
	static Id = 'HIIPZ';
	version = 2;
	constructor() {
		super(HIIPZ.Id);
	}
	elements = [
		new AlphaNumeric('orderId', 1, 1, 99),
		new Numeric('cCode', 0, 1, 1),
		new Numeric('status', 0, 1, 1),
	];
}
