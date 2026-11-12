import { AlphaNumeric } from '../dataElements/AlphaNumeric.js';
import { Numeric } from '../dataElements/Numeric.js';
import { type Account, AccountGroup } from '../dataGroups/Account.js';
import type { SegmentWithContinuationMark } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

/** Statement formats of HKEKA: 1 = MT940, 2 = ISO 8583, 3 = PDF */
export type StatementFormat = 1 | 2 | 3;

export type HKEKASegment = SegmentWithContinuationMark & {
	account: Account;
	format?: StatementFormat;
	statementNumber?: number;
	statementYear?: number;
	maxEntries?: number;
};

/**
 * Request an account statement (Kontoauszug), versions 2 and 3 (v3 adds the year).
 */
export class HKEKA extends SegmentDefinition {
	static Id = 'HKEKA';
	static Version = 3;
	constructor() {
		super(HKEKA.Id);
	}
	version = HKEKA.Version;
	elements = [
		new AccountGroup('account', 1, 1),
		new Numeric('format', 0, 1, 1),
		new Numeric('statementNumber', 0, 1, 5),
		new Numeric('statementYear', 0, 1, 4, 3),
		new Numeric('maxEntries', 0, 1, 4),
		new AlphaNumeric('continuationMark', 0, 1, 35),
	];
}
