import { AlphaNumeric } from '../dataElements/AlphaNumeric.js';
import { Binary } from '../dataElements/Binary.js';
import { Numeric } from '../dataElements/Numeric.js';
import type { Segment } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

export type HKVPPSegment = Segment & {
	/**
	 * Unterstützte Payment Status Reports: the pain.002 descriptor the client reads the bank's
	 * report in (one entry; the group allows up to 99). The bank lists its own in HIVPPS.
	 */
	sepaDescriptor: string;
	/** Polling-ID from an earlier HIVPP, when the bank checks asynchronously and is asked again */
	pollingId?: string;
	/** Maximale Anzahl Einträge (batch reports only) */
	maxEntries?: number;
	/** Aufsetzpunkt from code 3040, when the bank answered in parts */
	resumePoint?: string;
};

/**
 * Verification of Payee request (Namensabgleich Prüfauftrag), sent in the same message
 * immediately before the payment order it checks (HKCCS, HKIPZ, …). The bank answers with HIVPP.
 * When the result is not a clean match the bank waits for HKVPA (the release) before it
 * executes the order.
 *
 * Source: FinTS 3.0 Schnittstellenspezifikation, Verification of Payee (DK, 2025). Field order as
 * implemented in python-fints (HKVPP1, merged 2025-11-27), which runs against German banks.
 */
export class HKVPP extends SegmentDefinition {
	static Id = 'HKVPP';
	static Version = 1;
	constructor() {
		super(HKVPP.Id);
	}
	version = HKVPP.Version;
	elements = [
		new AlphaNumeric('sepaDescriptor', 1, 1, 256),
		new Binary('pollingId', 0, 1),
		new Numeric('maxEntries', 0, 1, 4),
		new AlphaNumeric('resumePoint', 0, 1, 35),
	];
}
