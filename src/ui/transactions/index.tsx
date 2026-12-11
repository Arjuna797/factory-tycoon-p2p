import type { ComponentType } from 'react';
import { MM03, BP, ME13, ME03 } from './MasterData';
import { MMBE, MB52, MB51, MD04, MD01N } from './Stock';
import { ME51N, ME54N, ME5A, ME41, ME47, ME49 } from './Requisition';
import { ME21N, ME29N, ME9F, ME23N, ME2M, ME80FN } from './PurchaseOrder';
import { MIGO } from './Migo';
import { QA32, QA11 } from './Quality';
import { MIRO, MRBR, MR11, MRRL } from './Invoice';
import { FBL1N, F110, F53 } from './Payment';
import { ME31L, ME38, ME2O, ML81N, ME61 } from './Agreements';
import { SE16NScreen } from '../views/SE16N';

type Screen = ComponentType<{ params?: Record<string, string> }>;

export const screens: Record<string, Screen> = {
  MM03, BP, ME13, ME03: () => <ME03 />, ME01: () => <ME03 tcode="ME01" />, MMBE, MB52, MB51, MD04, MD01N,
  ME51N, ME54N, ME5A, ME41, ME47, ME49,
  ME21N, ME29N, ME9F, ME23N, ME2M: () => <ME2M />, ME2N: () => <ME2M tcode="ME2N" />, ME80FN,
  MIGO, QA32, QA11, MIRO, MRBR, MR11, MRRL, FBL1N, F110, 'F-53': F53,
  ME31L, ME38, ME2O, ML81N, ME61, SE16N: SE16NScreen,
};
