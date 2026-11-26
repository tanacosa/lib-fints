import { AlphaNumeric } from '../dataElements/AlphaNumeric.js';
import { Binary } from '../dataElements/Binary.js';
import { Numeric } from '../dataElements/Numeric.js';
import {
	type InternationalAccount,
	InternationalAccountGroup,
} from '../dataGroups/InternationalAccount.js';
import type { Segment } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

export type HIIPSSegment = Segment & {
	account: InternationalAccount;
	sepaDescriptor?: string;
	sepaPainMessage?: string;
	orderId: string;
	/** SEPA-C-Code (v2: 3 = delete, 4 = recall) */
	cCode?: number;
	/** Status SEPA-Auftrag, see `InstantPaymentStatus` */
	status?: number;
};

/**
 * Status of a SEPA instant credit transfer (SEPA-Instant Payment Status rückmelden), answer to HKIPS.
 *
 * See C.10.2.9.2 in the FinTS 3.0 Geschäftsvorfälle specification (2022-04-15).
 */
export class HIIPS extends SegmentDefinition {
	static Id = 'HIIPS';
	version = 1;
	constructor() {
		super(HIIPS.Id);
	}
	elements = [
		new InternationalAccountGroup('account', 1, 1),
		new AlphaNumeric('sepaDescriptor', 0, 1, 256),
		new Binary('sepaPainMessage', 0, 1),
		new AlphaNumeric('orderId', 1, 1, 99),
		new Numeric('cCode', 0, 1, 1),
		new Numeric('status', 0, 1, 1),
	];
}
