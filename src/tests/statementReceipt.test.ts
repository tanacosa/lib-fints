import { describe, expect, it } from 'vitest';
import { Dialog } from '../dialog.js';
import {
	AccountStatementDocumentInteraction,
	type StatementDocumentRequest,
	type StatementDocumentResponse,
} from '../interactions/accountStatementDocumentInteraction.js';
import { StatementReceiptInteraction } from '../interactions/statementReceiptInteraction.js';
import { Message } from '../message.js';
import { decode, encode } from '../segment.js';
import type { HIEKPSSegment } from '../segments/HIEKPS.js';
import { HKQTG, type HKQTGSegment } from '../segments/HKQTG.js';
import { registerSegments } from '../segments/registry.js';
import { testConfig } from './testConfig.js';

registerSegments();

const PDF = '%PDF-1.4 statement';
const withCode = `HIEKP:4:1:3+@${PDF.length}@${PDF}+@4@Q123'`;
const withoutCode = `HIEKP:4:1:3+@${PDF.length}@${PDF}'`;

describe('HKQTG v1', () => {
	it('encodes a receipt with the bank’s code', () => {
		const segment: HKQTGSegment = {
			header: { segId: HKQTG.Id, segNr: 3, version: 1 },
			receiptCode: 'Q123',
		};
		expect(encode(segment)).toBe("HKQTG:3:1+@4@Q123'");
	});

	it('encodes a receipt without a code', () => {
		expect(encode({ header: { segId: HKQTG.Id, segNr: 3, version: 1 } } as HKQTGSegment)).toBe(
			"HKQTG:3:1'",
		);
	});
});

describe('HIEKPS (Kontoauszug PDF Parameter)', () => {
	it('v2 decodes "Quittierung benötigt"', () => {
		const segment = decode("HIEKPS:30:2:4+1+1+0+J:J:N:J'") as HIEKPSSegment;
		expect(segment.params).toEqual({
			statementNumberAllowed: true,
			receiptRequired: true,
			entryCountAllowed: false,
			base64Encoded: true,
		});
	});

	it('v1 has no base64 flag', () => {
		const segment = decode("HIEKPS:30:1:4+1+1+0+J:N:N'") as HIEKPSSegment;
		expect(segment.params.receiptRequired).toBe(false);
		expect(segment.params.base64Encoded).toBeUndefined();
	});
});

describe('a statement queues its receipt in the same dialog', () => {
	function run(request: StatementDocumentRequest, hiekp: string, receiptRequired?: boolean) {
		const config = testConfig([
			{
				transId: 'HKEKP',
				versions: [1],
				tanRequired: false,
				params: receiptRequired === undefined ? undefined : { receiptRequired },
			},
			{ transId: 'HKQTG', versions: [1], tanRequired: false },
		]);
		const dialog = new Dialog(config, false);
		const interaction = new AccountStatementDocumentInteraction('0532013000', request);
		dialog.addCustomerInteraction(interaction);
		dialog.currentInteractionIndex = dialog.interactions.indexOf(interaction);
		const response = interaction.handleClientResponse(
			new Message([decode("HIRMG:2:2+0020::Auftrag ausgeführt'"), decode(hiekp)]),
		);
		const next = dialog.interactions[dialog.interactions.indexOf(interaction) + 1];
		return { response, next, config };
	}

	it('asked to acknowledge, with the bank’s code: the receipt follows the statement and carries the code', () => {
		const { next, config } = run({ acknowledge: true }, withCode);
		expect(next).toBeInstanceOf(StatementReceiptInteraction);
		const [segment] = (next as StatementReceiptInteraction).getSegments(config) as HKQTGSegment[];
		expect(segment.receiptCode).toBe('Q123');
	});

	it('asked to acknowledge, no code, but the bank requires a receipt: one receipt without a code', () => {
		const { next, config } = run({ acknowledge: true }, withoutCode, true);
		expect(next).toBeInstanceOf(StatementReceiptInteraction);
		expect(
			((next as StatementReceiptInteraction).getSegments(config) as HKQTGSegment[])[0].receiptCode,
		).toBeUndefined();
	});

	it('asked to acknowledge, but the bank wants none: no receipt', () => {
		const { next } = run({ acknowledge: true }, withoutCode, false);
		expect(next).not.toBeInstanceOf(StatementReceiptInteraction);
	});

	it('not asked to acknowledge: no receipt, even with a code (the default)', () => {
		const { response, next } = run({}, withCode);
		expect(next).not.toBeInstanceOf(StatementReceiptInteraction);
		expect((response as StatementDocumentResponse).documents[0].receiptCode).toBe('Q123');
	});
});
