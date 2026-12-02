/**
 * Set-up file of `onLocalSession.config.ts`: every `createSession` of the test file that follows returns the
 * session over the in-process universe (`sessionsOverTheUniverse` of src/session).
 */
import { sessionsOverTheUniverse } from '@/session';

sessionsOverTheUniverse(true);
