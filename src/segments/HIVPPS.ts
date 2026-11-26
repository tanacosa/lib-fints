import { AlphaNumeric } from '../dataElements/AlphaNumeric.js';
import { Numeric } from '../dataElements/Numeric.js';
import { YesNo } from '../dataElements/YesNo.js';
import {
	BusinessTransactionParameter,
	type BusinessTransactionParameterSegment,
} from './businessTransactionParameter.js';

export type HIVPPSSegment = BusinessTransactionParameterSegment<HIVPPSParameter>;

export type HIVPPSParameter = {
	maxTransactionsOptIn?: number;
	structuredNotice?: boolean;
	/** Art der Lieferung Payment Status Report: V complete, S piecemeal */
	reportDelivery?: string;
	batchPaymentAllowed?: boolean;
	entryCountAllowed?: boolean;
	/** The pain.002 descriptor(s) the bank reports in */
	supportedReportFormats?: string;
	/** VOP-pflichtiger Zahlungsverkehrsauftrag: the payment orders that need a name check (e.g. HKCCS) */
	vopRequiredOrders?: string[];
};

/**
 * Parameters for the Verification of Payee request (Namensabgleich Prüfauftrag Parameter).
 * Field order as implemented in python-fints (HIVPPS1).
 */
export class HIVPPS extends BusinessTransactionParameter {
	static Id = 'HIVPPS';
	version = 1;

	constructor() {
		super(HIVPPS.Id, [
			new Numeric('maxTransactionsOptIn', 0, 1, 7),
			new YesNo('structuredNotice', 0, 1),
			new AlphaNumeric('reportDelivery', 0, 1, 1),
			new YesNo('batchPaymentAllowed', 0, 1),
			new YesNo('entryCountAllowed', 0, 1),
			new AlphaNumeric('supportedReportFormats', 0, 1, 1024),
			new AlphaNumeric('vopRequiredOrders', 0, 99, 6),
		]);
	}
}
