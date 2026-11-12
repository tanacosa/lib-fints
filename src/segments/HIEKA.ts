import { AlphaNumeric } from '../dataElements/AlphaNumeric.js';
import { Binary } from '../dataElements/Binary.js';
import { Dat } from '../dataElements/Dat.js';
import { Numeric } from '../dataElements/Numeric.js';
import { DataGroup } from '../dataGroups/DataGroup.js';
import type { Segment } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

export type HIEKASegment = Segment & {
	format: number;
	period: { from: Date; to: Date };
	document: string;
	closingInfo?: string;
	conditionsInfo?: string;
	advertisement?: string;
	iban?: string;
	bic?: string;
	name1?: string;
	name2?: string;
	name3?: string;
	receiptCode?: string;
};

/**
 * Account statement, response to HKEKA (versions 2 and 3 share this layout).
 */
export class HIEKA extends SegmentDefinition {
	static Id = 'HIEKA';
	version = 3;
	constructor() {
		super(HIEKA.Id);
	}
	elements = [
		new Numeric('format', 1, 1, 1),
		new DataGroup('period', [new Dat('from', 1, 1), new Dat('to', 1, 1)], 1, 1),
		new Binary('document', 1, 1),
		new AlphaNumeric('closingInfo', 0, 1, 65536),
		new AlphaNumeric('conditionsInfo', 0, 1, 65536),
		new AlphaNumeric('advertisement', 0, 1, 65536),
		new AlphaNumeric('iban', 0, 1, 34),
		new AlphaNumeric('bic', 0, 1, 11),
		new AlphaNumeric('name1', 0, 1, 35),
		new AlphaNumeric('name2', 0, 1, 35),
		new AlphaNumeric('name3', 0, 1, 35),
		new Binary('receiptCode', 0, 1),
	];
}
