import { AlphaNumeric } from '../dataElements/AlphaNumeric.js';
import { DataGroup } from '../dataGroups/DataGroup.js';
import {
	type InternationalAccount,
	InternationalAccountGroup,
} from '../dataGroups/InternationalAccount.js';
import type { Segment } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

export type HKIPSSegment = Segment & {
	account: InternationalAccount;
	/** Unterstützte SEPA pain messages: the pain.001 URNs this client reads (one group, ':' between) */
	supportedPainMessages: string[];
	/** Auftragsidentifikation from the HIIPZ answer to the transfer */
	orderId: string;
};

/**
 * Ask the status of an earlier SEPA instant credit transfer (SEPA-Instant Payment Status
 * anfordern). The answer is HIIPS; code 3045 means "ask again".
 *
 * See C.10.2.9.2 in the FinTS 3.0 Geschäftsvorfälle specification (2022-04-15).
 */
export class HKIPS extends SegmentDefinition {
	static Id = 'HKIPS';
	static Version = 1;
	constructor() {
		super(HKIPS.Id);
	}
	version = HKIPS.Version;
	elements = [
		new InternationalAccountGroup('account', 1, 1),
		new DataGroup('supportedPainMessages', [new AlphaNumeric('descriptor', 1, 99, 256)], 1, 1),
		new AlphaNumeric('orderId', 1, 1, 99),
	];
}
