import { browserLocalPersistence, Persistence } from 'firebase/auth';

/** Version web : la session est gardée dans le navigateur. */
export const authPersistence: Persistence = browserLocalPersistence;
