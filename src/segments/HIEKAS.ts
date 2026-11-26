import { Numeric } from '../dataElements/Numeric.js';
import { YesNo } from '../dataElements/YesNo.js';
import {
	BusinessTransactionParameter,
	type BusinessTransactionParameterSegment,
} from './businessTransactionParameter.js';

export type HIEKASSegment = BusinessTransactionParameterSegment<HIEKASParameter>;

export type HIEKASParameter = {
	statementNumberAllowed?: boolean;
	/** Quittierung benötigt: each statement is to be acknowledged with HKQTG */
	receiptRequired?: boolean;
	entryCountAllowed?: boolean;
	/** 1 MT940, 2 ISO 8583, 3 PDF */
	supportedFormats?: number[];
};

/**
 * Parameters for HKEKA (Parameter Kontoauszug).
 * See the Data Dictionary "Parameter Kontoauszug" (2022-04-15).
 */
export class HIEKAS extends BusinessTransactionParameter {
	static Id = 'HIEKAS';
	version = 3;

	constructor() {
		super(HIEKAS.Id, [
			new YesNo('statementNumberAllowed', 0, 1),
			new YesNo('receiptRequired', 0, 1),
			new YesNo('entryCountAllowed', 0, 1),
			new Numeric('supportedFormats', 0, 9, 1),
		]);
	}
}
