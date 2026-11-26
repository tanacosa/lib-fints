import { YesNo } from '../dataElements/YesNo.js';
import {
	BusinessTransactionParameter,
	type BusinessTransactionParameterSegment,
} from './businessTransactionParameter.js';

export type HIEKPSSegment = BusinessTransactionParameterSegment<HIEKPSParameter>;

export type HIEKPSParameter = {
	statementNumberAllowed?: boolean;
	/** Quittierung benötigt: each statement is to be acknowledged with HKQTG */
	receiptRequired?: boolean;
	entryCountAllowed?: boolean;
	/** v2: the PDF arrives base64 encoded */
	base64Encoded?: boolean;
};

/**
 * Parameters for HKEKP (Kontoauszug PDF Parameter).
 * See C.2.5.2 and the Data Dictionary "Parameter Kontoauszug PDF" (2022-04-15).
 */
export class HIEKPS extends BusinessTransactionParameter {
	static Id = 'HIEKPS';
	version = 2;

	constructor() {
		super(HIEKPS.Id, [
			new YesNo('statementNumberAllowed', 0, 1),
			new YesNo('receiptRequired', 0, 1),
			new YesNo('entryCountAllowed', 0, 1),
			new YesNo('base64Encoded', 0, 1, 2),
		]);
	}
}
