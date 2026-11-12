import { Binary } from '../dataElements/Binary.js';
import type { Segment } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

export type HIEKPSegment = Segment & {
	document: string;
	receiptCode?: string;
};

/**
 * Account statement document in PDF format, response to HKEKP.
 * `document` holds the PDF bytes as a latin1 string.
 */
export class HIEKP extends SegmentDefinition {
	static Id = 'HIEKP';
	version = 1;
	constructor() {
		super(HIEKP.Id);
	}
	elements = [new Binary('document', 1, 1), new Binary('receiptCode', 0, 1)];
}
