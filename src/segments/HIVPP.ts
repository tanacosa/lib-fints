import { AlphaNumeric } from '../dataElements/AlphaNumeric.js';
import { Binary } from '../dataElements/Binary.js';
import { Dat } from '../dataElements/Dat.js';
import { Numeric } from '../dataElements/Numeric.js';
import { Time } from '../dataElements/Time.js';
import { DataGroup } from '../dataGroups/DataGroup.js';
import type { TimeStamp } from '../dataGroups/TimeStamp.js';
import type { Segment } from '../segment.js';
import { SegmentDefinition } from '../segmentDefinition.js';

/** Ergebnis VOP-Prüfung Einzeltransaktion */
export type HIVPPSingleResult = {
	recipientIban?: string;
	ibanInfo?: string;
	/** Abweichender Empfängername: the name the payee's bank holds, on a close match */
	closeMatchName?: string;
	otherIdentification?: string;
	/** VOP-Prüfergebnis: RCVC match, RVMC close match, RVNM no match, RVNA not possible, PDNG pending */
	result?: string;
	/** Grund RVNA */
	notApplicableReason?: string;
};

export type HIVPPSegment = Segment & {
	/** VOP-ID: names this check in the release (HKVPA) */
	vopId?: string;
	vopIdValidUntil?: TimeStamp;
	/** Polling-ID: the check is still running; send HKVPP again with it */
	pollingId?: string;
	paymentStatusReportDescriptor?: string;
	/** pain.002 report, for a batch; excludes `singleResult` */
	paymentStatusReport?: string;
	singleResult?: HIVPPSingleResult;
	/** Aufklärungstext Autorisierung trotz Abweichung: the bank's text to show before a release */
	authorizationNotice?: string;
	/** Wartezeit vor nächster Abfrage, in seconds */
	waitSeconds?: number;
};

/**
 * Verification of Payee result (Namensabgleich Prüfergebnis), answer to HKVPP.
 *
 * Source: FinTS 3.0 Schnittstellenspezifikation, Verification of Payee (DK, 2025). Field order as
 * implemented in python-fints (HIVPP1, merged 2025-11-27).
 */
export class HIVPP extends SegmentDefinition {
	static Id = 'HIVPP';
	version = 1;
	constructor() {
		super(HIVPP.Id);
	}
	elements = [
		new Binary('vopId', 0, 1),
		new DataGroup('vopIdValidUntil', [new Dat('date', 1, 1), new Time('time', 1, 1)], 0, 1),
		new Binary('pollingId', 0, 1),
		new AlphaNumeric('paymentStatusReportDescriptor', 0, 1, 256),
		new Binary('paymentStatusReport', 0, 1),
		new DataGroup(
			'singleResult',
			[
				new AlphaNumeric('recipientIban', 0, 1, 34),
				new AlphaNumeric('ibanInfo', 0, 1, 140),
				new AlphaNumeric('closeMatchName', 0, 1, 140),
				new AlphaNumeric('otherIdentification', 0, 1, 256),
				new AlphaNumeric('result', 0, 1, 4),
				new AlphaNumeric('notApplicableReason', 0, 1, 256),
			],
			0,
			1,
		),
		new AlphaNumeric('authorizationNotice', 0, 1, 65535),
		new Numeric('waitSeconds', 0, 1, 1),
	];
}
