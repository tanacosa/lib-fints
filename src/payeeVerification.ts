import type { FinTSConfig } from './config.js';
import type { TimeStamp } from './dataGroups/TimeStamp.js';
import { extractVopResult } from './interactions/vopCheck.js';
import type { Message } from './message.js';
import { HIVPP, type HIVPPSegment } from './segments/HIVPP.js';
import type { HIVPPSParameter } from './segments/HIVPPS.js';
import { HKVPA, type HKVPASegment } from './segments/HKVPA.js';
import { HKVPP, type HKVPPSegment } from './segments/HKVPP.js';

/** What the payee's bank said about the name, in plain words. */
export type PayeeVerificationResult =
	| 'match'
	| 'closeMatch'
	| 'noMatch'
	| 'notApplicable'
	| 'pending';

const RESULTS: Record<string, PayeeVerificationResult> = {
	RCVC: 'match',
	RVMC: 'closeMatch',
	RVNM: 'noMatch',
	RVNA: 'notApplicable',
	PDNG: 'pending',
};

/** The bank's answer to a name check (HIVPP), for one payment. */
export interface PayeeVerification {
	/** The result in plain words; absent when the bank sent none (a batch report, or still polling) */
	result?: PayeeVerificationResult;
	/** The bank's own code (RCVC, RVMC, RVNM, RVNA, PDNG) */
	resultCode?: string;
	/** Names this check in the release (HKVPA); send it back to execute after a mismatch */
	vopId?: string;
	vopIdValidUntil?: TimeStamp;
	/** The check is still running: ask again (HKVPP with this id) after `waitSeconds` */
	pollingId?: string;
	waitSeconds?: number;
	/** The name the payee's bank holds, on a close match */
	closeMatchName?: string;
	recipientIban?: string;
	otherIdentification?: string;
	/** Why the check was not possible (RVNA) */
	notApplicableReason?: string;
	/** The bank's text to show the person before they release a payment that did not match */
	authorizationNotice?: string;
	/** pain.002 report, for a batch */
	paymentStatusReport?: string;
}

/** The name check in a bank message (HIVPP), or undefined when there is none. */
export function readPayeeVerification(message: Message): PayeeVerification | undefined {
	const hivpp = message.findSegment<HIVPPSegment>(HIVPP.Id);
	if (!hivpp) return undefined;
	const code = hivpp.singleResult?.result;
	const verification: PayeeVerification = {
		result: code ? RESULTS[code] : undefined,
		resultCode: code,
		vopId: hivpp.vopId,
		vopIdValidUntil: hivpp.vopIdValidUntil,
		pollingId: hivpp.pollingId,
		waitSeconds: hivpp.waitSeconds,
		closeMatchName: hivpp.singleResult?.closeMatchName,
		recipientIban: hivpp.singleResult?.iban,
		otherIdentification: hivpp.singleResult?.otherIdentification,
		notApplicableReason: hivpp.singleResult?.notApplicableReason,
		authorizationNotice: hivpp.notice,
		paymentStatusReport: hivpp.paymentStatusReport,
	};
	// A final answer (it carries the VoP ID) is read the library's way, from the single result,
	// the pain.002 report or both; where they disagree the one that is not a match wins.
	// An answer it cannot read keeps the fields above, and no result where there was none.
	if (hivpp.vopId && (hivpp.singleResult || hivpp.paymentStatusReport)) {
		try {
			const read = extractVopResult(hivpp, hivpp.notice, false);
			verification.result = read.result;
			verification.resultCode = read.code ?? verification.resultCode;
			verification.closeMatchName = read.suggestedName ?? verification.closeMatchName;
			verification.recipientIban = read.iban ?? verification.recipientIban;
			verification.notApplicableReason =
				read.notApplicableReason ?? verification.notApplicableReason;
		} catch {
			// left as the single result says
		}
	}
	return verification;
}

/**
 * The pain.002 format a name check for `orderSegId` (e.g. HKCCS) is asked in, from the bank's
 * HIVPPS; undefined when the bank lists no name check for that order.
 */
export function payeeVerificationFormat(
	config: FinTSConfig,
	orderSegId: string,
): string | undefined {
	const params = config.getTransactionParameters<HIVPPSParameter>(HKVPP.Id);
	if (!params) return undefined;
	if (
		params.vopRequiredTransactions?.length &&
		!params.vopRequiredTransactions.includes(orderSegId)
	)
		return undefined;
	return params.supportedReportFormats || undefined;
}

/** The name-check request to send immediately before a payment order (HKVPP). */
export function payeeVerificationRequest(
	sepaDescriptor: string,
	opts: { pollingId?: string; resumePoint?: string } = {},
): HKVPPSegment {
	return {
		header: { segId: HKVPP.Id, segNr: 0, version: HKVPP.Version },
		supportedReports: [sepaDescriptor],
		pollingId: opts.pollingId,
		touchdownPoint: opts.resumePoint,
	};
}

/** The release that tells the bank to execute although the name did not match cleanly (HKVPA). */
export function payeeVerificationRelease(vopId: string): HKVPASegment {
	return { header: { segId: HKVPA.Id, segNr: 0, version: HKVPA.Version }, vopId };
}
