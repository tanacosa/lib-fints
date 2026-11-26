import { Binary } from '../dataElements/Binary.js';
import type { Segment } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

export type HKQTGSegment = Segment & {
	/** Quittungscode: required when the bank sent one with the message being acknowledged */
	receiptCode?: string;
};

/**
 * Receipt (Empfangsquittung): the client confirms that the bank's immediately preceding answer in
 * this dialog (e.g. a statement document) arrived. Banks that require it say so in the order's
 * parameters ("Quittierung benötigt", HIEKPS / HIEKAS).
 *
 * See C.9.4 in the FinTS 3.0 Geschäftsvorfälle specification (2022-04-15).
 */
export class HKQTG extends SegmentDefinition {
	static Id = 'HKQTG';
	static Version = 1;
	constructor() {
		super(HKQTG.Id);
	}
	version = HKQTG.Version;
	elements = [new Binary('receiptCode', 0, 1)];
}
