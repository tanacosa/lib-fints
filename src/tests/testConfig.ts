import { AccountType } from '../bankAccount.js';
import type { BankTransaction } from '../bankTransaction.js';
import { Language } from '../codes.js';
import { FinTSConfig } from '../config.js';

/** A config for one Sparkasse-like account, with the given business transactions in the BPD. */
export function testConfig(allowedTransactions: BankTransaction[]): FinTSConfig {
	return FinTSConfig.fromBankingInformation('product', '1.0', {
		systemId: 'SYSTEM01',
		bpd: {
			version: 1,
			url: 'https://bank.example.com/fints',
			countryCode: 280,
			bankId: '10050000',
			bankName: 'Example Sparkasse',
			allowedTransactions,
			maxTransactionsPerMessage: 1,
			supportedLanguages: [Language.German],
			supportedHbciVersions: [300],
			supportedTanMethods: [],
			availableTanMethodIds: [],
		},
		upd: {
			version: 1,
			usage: 0,
			bankAccounts: [
				{
					accountNumber: '0532013000',
					bank: { bankId: '10050000', country: 280 },
					iban: 'DE89370400440532013000',
					bic: 'BELADEBEXXX',
					customerId: 'customer1',
					accountType: AccountType.CheckingAccount,
					currency: 'EUR',
					holder1: 'Test User',
				},
			],
		},
		bankMessages: [],
	});
}
