import { describe, expect, it } from 'vitest';
import { decode, encode } from '../segment.js';
import type { HIEKASegment } from '../segments/HIEKA.js';
import type { HIEKPSegment } from '../segments/HIEKP.js';
import { HKEKA, type HKEKASegment } from '../segments/HKEKA.js';
import { HKEKP, type HKEKPSegment } from '../segments/HKEKP.js';
import { statementPdfBytes } from '../interactions/accountStatementDocumentInteraction.js';
import { registerSegments } from '../segments/registry.js';

registerSegments();

const bank = { country: 280, bankId: '37040044' };

describe('HKEKP v1', () => {
	it('encodes a request for statement 7 of 2025', () => {
		const segment: HKEKPSegment = {
			header: { segId: HKEKP.Id, segNr: 3, version: 1 },
			account: { iban: 'DE89370400440532013000', bic: 'COBADEFFXXX', accountNumber: '0532013000', bank },
			statementNumber: 7,
			statementYear: 2025,
		};
		expect(encode(segment)).toBe(
			"HKEKP:3:1+DE89370400440532013000:COBADEFFXXX:0532013000::280:37040044+7+2025'",
		);
	});

	it('encodes a request for the statements not yet collected', () => {
		const segment: HKEKPSegment = {
			header: { segId: HKEKP.Id, segNr: 3, version: 1 },
			account: { iban: 'DE89370400440532013000', bic: 'COBADEFFXXX', accountNumber: '0532013000', bank },
		};
		expect(encode(segment)).toBe(
			"HKEKP:3:1+DE89370400440532013000:COBADEFFXXX:0532013000::280:37040044'",
		);
	});

	it('decodes the PDF bytes of HIEKP unchanged', () => {
		const pdf = "%PDF-1.4\n\xe4\xff'+:?@";
		const text = `HIEKP:4:1:3+@${pdf.length}@${pdf}+@4@Q123'`;
		const segment = decode(text) as HIEKPSegment;
		expect(segment.document).toBe(pdf);
		expect(segment.receiptCode).toBe('Q123');
	});
});

describe('HKEKA', () => {
	it('v3 carries the year', () => {
		const segment: HKEKASegment = {
			header: { segId: HKEKA.Id, segNr: 3, version: 3 },
			account: { accountNumber: '0532013000', bank },
			format: 3,
			statementNumber: 7,
			statementYear: 2025,
		};
		expect(encode(segment)).toBe("HKEKA:3:3+0532013000::280:37040044+3+7+2025'");
	});

	it('v2 has no year', () => {
		const segment: HKEKASegment = {
			header: { segId: HKEKA.Id, segNr: 3, version: 2 },
			account: { accountNumber: '0532013000', bank },
			format: 3,
			statementNumber: 7,
			statementYear: 2025,
		};
		expect(encode(segment)).toBe("HKEKA:3:2+0532013000::280:37040044+3+7'");
	});

	it('decodes HIEKA with period and document', () => {
		const text = "HIEKA:4:3:3+3+20250701:20250731+@4@%PDF++++DE89370400440532013000+COBADEFFXXX'";
		const segment = decode(text) as HIEKASegment;
		expect(segment.format).toBe(3);
		expect(segment.document).toBe('%PDF');
		expect(segment.iban).toBe('DE89370400440532013000');
		expect(segment.period.from.getFullYear()).toBe(2025);
	});
});

describe('statementPdfBytes', () => {
	it('decodes a base64-wrapped PDF', () => {
		const raw = '%PDF-1.7\n\xe4';
		const wrapped = Buffer.from(raw, 'latin1').toString('base64');
		expect(Buffer.from(statementPdfBytes(wrapped)).toString('latin1')).toBe(raw);
	});

	it('keeps a raw PDF byte for byte', () => {
		const raw = '%PDF-1.4\n\xe4\xff';
		expect(Buffer.from(statementPdfBytes(raw)).toString('latin1')).toBe(raw);
	});
});
