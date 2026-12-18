import { describe, expect, it } from 'vitest';
import {
	type ClientResponse,
	CustomerOrderInteraction,
} from '../interactions/customerInteraction.js';
import { Message } from '../message.js';
import {
	payeeVerificationFormat,
	payeeVerificationRelease,
	payeeVerificationRequest,
	readPayeeVerification,
} from '../payeeVerification.js';
import { decode, encode } from '../segment.js';
import type { HIVPPSSegment } from '../segments/HIVPPS.js';
import { registerSegments } from '../segments/registry.js';
import { testConfig } from './testConfig.js';

registerSegments();

const PSR = 'urn:iso:std:iso:20022:tech:xsd:pain.002.001.10';
const esc = (v: string) => v.replaceAll(':', '?:');
const CLOSE_MATCH =
	"HIVPP:5:1:3+@8@VOPID123+20251201:120000++++DE02120300000000202051::Max Mustermann::RVMC+Der Name weicht ab.+2'";

describe('HKVPP v1 (the name-check request)', () => {
	it('encodes the descriptor alone as before (what the transfer sends today)', () => {
		expect(
			encode({
				...payeeVerificationRequest(PSR),
				header: { segId: 'HKVPP', segNr: 3, version: 1 },
			}),
		).toBe(`HKVPP:3:1+${esc(PSR)}'`);
	});

	it('asks again with the polling id when the bank checks asynchronously', () => {
		const segment = {
			...payeeVerificationRequest(PSR, { pollingId: 'POLL1' }),
			header: { segId: 'HKVPP', segNr: 3, version: 1 },
		};
		expect(encode(segment)).toBe(`HKVPP:3:1+${esc(PSR)}+@5@POLL1'`);
	});
});

describe('HIVPP v1 (the bank’s result)', () => {
	it('reads a close match with the name the payee’s bank holds', () => {
		const result = readPayeeVerification(new Message([decode(CLOSE_MATCH)]));
		expect(result).toMatchObject({
			result: 'closeMatch',
			resultCode: 'RVMC',
			vopId: 'VOPID123',
			closeMatchName: 'Max Mustermann',
			recipientIban: 'DE02120300000000202051',
			authorizationNotice: 'Der Name weicht ab.',
			waitSeconds: 2,
		});
	});

	it('names each result code in plain words', () => {
		const read = (code: string) =>
			readPayeeVerification(
				new Message([decode(`HIVPP:5:1:3+@2@ID+++++DE02120300000000202051::::${code}'`)]),
			)?.result;
		expect([read('RCVC'), read('RVMC'), read('RVNM'), read('RVNA'), read('PDNG')]).toEqual([
			'match',
			'closeMatch',
			'noMatch',
			'notApplicable',
			'pending',
		]);
	});

	it('a still-running check carries only a polling id', () => {
		const result = readPayeeVerification(new Message([decode("HIVPP:5:1:3+++@5@POLL1+++++3'")]));
		expect(result).toMatchObject({ pollingId: 'POLL1', waitSeconds: 3, result: undefined });
	});

	it('a message without HIVPP has no name check', () => {
		expect(
			readPayeeVerification(new Message([decode("HIRMG:2:2+0020::Auftrag ausgeführt'")])),
		).toBeUndefined();
	});
});

describe('the result reaches every response', () => {
	class AnyOrder extends CustomerOrderInteraction {
		constructor() {
			super('HKCCS', 'HICCS');
		}
		createSegments() {
			return [];
		}
		handleResponse() {}
	}

	it('also when the bank still wants a TAN (the result comes before the release)', () => {
		const message = new Message([
			decode("HIRMG:2:2+3955::Sicherheitsfreigabe erfolgt über anderen Kanal'"),
			decode(CLOSE_MATCH),
			decode("HITAN:6:7:4+4++REF1+Bitte freigeben'"),
		]);
		const response: ClientResponse = new AnyOrder().handleClientResponse(message);
		expect(response.requiresTan).toBe(true);
		expect(response.payeeVerification?.result).toBe('closeMatch');
	});
});

describe('HKVPA v1 (the release)', () => {
	it('names the check by its VOP-ID', () => {
		expect(
			encode({
				...payeeVerificationRelease('VOPID123'),
				header: { segId: 'HKVPA', segNr: 3, version: 1 },
			}),
		).toBe("HKVPA:3:1+@8@VOPID123'");
	});
});

describe('HIVPPS v1 (the bank’s parameters)', () => {
	const hivpps = decode(`HIVPPS:20:1:4+1+1+0+1:J:V:N:N:${esc(PSR)}:HKCCS:HKIPZ'`) as HIVPPSSegment;

	it('decodes the formats and the orders that need a name check', () => {
		expect(hivpps.params).toMatchObject({
			supportedReportFormats: PSR,
			vopRequiredTransactions: ['HKCCS', 'HKIPZ'],
		});
	});

	it('gives the format for an order that needs a check, nothing for one that does not', () => {
		const config = testConfig([
			{ transId: 'HKVPP', versions: [1], tanRequired: false, params: hivpps.params },
		]);
		expect(payeeVerificationFormat(config, 'HKCCS')).toBe(PSR);
		expect(payeeVerificationFormat(config, 'HKSAL')).toBeUndefined();
	});
});
