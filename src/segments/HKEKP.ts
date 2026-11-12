import { AlphaNumeric } from '../dataElements/AlphaNumeric.js';
import { Numeric } from '../dataElements/Numeric.js';
import {
	type InternationalAccount,
	InternationalAccountGroup,
} from '../dataGroups/InternationalAccount.js';
import type { SegmentWithContinuationMark } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

export type HKEKPSegment = SegmentWithContinuationMark & {
	account: InternationalAccount;
	statementNumber?: number;
	statementYear?: number;
	maxEntries?: number;
};

/**
 * Request an account statement document in PDF format (Kontoauszug im PDF-Format).
 * Without number and year the bank returns the statements not yet collected.
 */
export class HKEKP extends SegmentDefinition {
	static Id = 'HKEKP';
	static Version = 1;
	constructor() {
		super(HKEKP.Id);
	}
	version = HKEKP.Version;
	elements = [
		new InternationalAccountGroup('account', 1, 1),
		new Numeric('statementNumber', 0, 1, 5),
		new Numeric('statementYear', 0, 1, 4),
		new Numeric('maxEntries', 0, 1, 4),
		new AlphaNumeric('continuationMark', 0, 1, 35),
	];
}
