import { describe, expect, it } from 'vitest';
import { InstantPaymentStatus } from '../codes.js';
import {
	InstantPaymentStatusInteraction,
	type InstantPaymentStatusResponse,
} from '../interactions/instantPaymentStatusInteraction.js';
import { Message } from '../message.js';
import { decode, encode } from '../segment.js';
import type { HIIPSSegment } from '../segments/HIIPS.js';
import type { HIIPZSegment } from '../segments/HIIPZ.js';
import { HKIPS, type HKIPSSegment } from '../segments/HKIPS.js';
import { registerSegments } from '../segments/registry.js';
import { testConfig } from './testConfig.js';

registerSegments();

const PAIN = 'urn:iso:std:iso:20022:tech:xsd:pain.001.001.09';
const PAIN03 = 'urn:iso:std:iso:20022:tech:xsd:pain.001.001.03';
/** FinTS escapes ':' inside a value with '?'. */
const esc = (v: string) => v.replaceAll(':', '?:');
const account = {
	iban: 'DE89370400440532013000',
	bic: 'BELADEBEXXX',
	accountNumber: '0532013000',
	bank: { country: 280, bankId: '10050000' },
};

describe('HKIPS v1', () => {
	it('encodes a status query for an order id', () => {
		const segment: HKIPSSegment = {
			header: { segId: HKIPS.Id, segNr: 3, version: 1 },
			account,
			supportedPainMessages: [PAIN03, PAIN],
			orderId: 'ORDER-4711',
		};
		expect(encode(segment)).toBe(
			`HKIPS:3:1+DE89370400440532013000:BELADEBEXXX:0532013000::280:10050000+${esc(PAIN03)}:${esc(PAIN)}+ORDER-4711'`,
		);
	});
});

describe('HIIPZ and HIIPS', () => {
	it('HIIPZ v2 carries the order id and the status', () => {
		const segment = decode("HIIPZ:4:2:3+ORDER-4711++7'") as HIIPZSegment;
		expect(segment.orderId).toBe('ORDER-4711');
		expect(segment.status).toBe(InstantPaymentStatus.Executed);
	});

	it('HIIPZ v1 with the order id alone', () => {
		const segment = decode("HIIPZ:4:1:3+ORDER-4711'") as HIIPZSegment;
		expect(segment.orderId).toBe('ORDER-4711');
		expect(segment.status).toBeUndefined();
	});

	it('HIIPS v1 carries the status of the order', () => {
		const segment = decode(
			"HIIPS:4:1:3+DE89370400440532013000:BELADEBEXXX:0532013000::280:10050000+++ORDER-4711++3'",
		) as HIIPSSegment;
		expect(segment.orderId).toBe('ORDER-4711');
		expect(segment.status).toBe(InstantPaymentStatus.InProgress);
	});
});

describe('InstantPaymentStatusInteraction', () => {
	const config = testConfig([
		{ transId: 'HKIPS', versions: [1], tanRequired: false },
		{
			transId: 'HKSPA',
			versions: [1],
			tanRequired: false,
			params: { supportedSepaFormats: [PAIN, 'urn:iso:std:iso:20022:tech:xsd:pain.008.001.08'] },
		},
	]);

	it('asks with the bank’s pain.001 formats only', () => {
		const [segment] = new InstantPaymentStatusInteraction('0532013000', 'ORDER-4711').getSegments(
			config,
		) as HKIPSSegment[];
		expect(segment.supportedPainMessages).toEqual([PAIN]);
		expect(segment.orderId).toBe('ORDER-4711');
	});

	function answer(...texts: string[]) {
		const interaction = new InstantPaymentStatusInteraction('0532013000', 'ORDER-4711');
		return interaction.handleClientResponse(
			new Message(texts.map((t) => decode(t))),
		) as InstantPaymentStatusResponse;
	}

	it('an executed transfer reads as executed', () => {
		const r = answer(
			"HIRMG:2:2+0020::Auftrag ausgeführt'",
			"HIIPS:4:1:3+DE89370400440532013000:BELADEBEXXX:0532013000::280:10050000+++ORDER-4711++7'",
		);
		expect(r.instantPayment).toEqual({
			orderId: 'ORDER-4711',
			status: 7,
			executed: true,
			rejected: false,
		});
		expect(r.askAgain).toBe(false);
	});

	it('a rejection by the payee’s bank reads as rejected', () => {
		const r = answer(
			"HIRMG:2:2+0020::Auftrag ausgeführt'",
			"HIIPS:4:1:3+DE89370400440532013000:BELADEBEXXX:0532013000::280:10050000+++ORDER-4711++9'",
		);
		expect(r.instantPayment?.rejected).toBe(true);
		expect(r.instantPayment?.executed).toBe(false);
	});

	it('code 3045 asks to query again', () => {
		const r = answer(
			"HIRMG:2:2+3045::SEPA-Instant Payment Statusabfrage HKIPS erneut durchführen'",
			"HIIPS:4:1:3+DE89370400440532013000:BELADEBEXXX:0532013000::280:10050000+++ORDER-4711++3'",
		);
		expect(r.askAgain).toBe(true);
		expect(r.instantPayment?.status).toBe(InstantPaymentStatus.InProgress);
	});
});
