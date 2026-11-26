import { Binary } from '../dataElements/Binary.js';
import type { Segment } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

export type HKVPASegment = Segment & {
	/** VOP-ID from the HIVPP answer */
	vopId: string;
};

/**
 * Verification of Payee release (Namensabgleich Ausführungsauftrag): the client tells the bank to
 * execute the payment order although the name check did not match cleanly (or the bank asked for
 * a release anyway). Sent with the same payment order and its HKTAN.
 *
 * Source: FinTS 3.0 Schnittstellenspezifikation, Verification of Payee (DK, 2025); python-fints HKVPA1.
 */
export class HKVPA extends SegmentDefinition {
	static Id = 'HKVPA';
	static Version = 1;
	constructor() {
		super(HKVPA.Id);
	}
	version = HKVPA.Version;
	elements = [new Binary('vopId', 1, 1)];
}
