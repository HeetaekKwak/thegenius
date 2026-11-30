import type { ComponentType } from 'react';
import { ShadowBidView } from './ShadowBidView';
import { DebtAuctionView } from './DebtAuctionView';
import { TriadHuntView } from './TriadHuntView';
import { TrustFundView } from './TrustFundView';
import { BlindCardView } from './BlindCardView';
import { SpotDiffView } from './SpotDiffView';
import type { GameViewProps } from './shared';

/** 게임 ID → 화면 컴포넌트. 새 게임을 추가하면 여기에 등록한다. */
export const GAME_VIEWS: Record<string, ComponentType<GameViewProps<never>>> = {
  'shadow-bid': ShadowBidView as ComponentType<GameViewProps<never>>,
  'debt-auction': DebtAuctionView as ComponentType<GameViewProps<never>>,
  'triad-hunt': TriadHuntView as ComponentType<GameViewProps<never>>,
  'trust-fund': TrustFundView as ComponentType<GameViewProps<never>>,
  'blind-card': BlindCardView as ComponentType<GameViewProps<never>>,
  'spot-diff': SpotDiffView as ComponentType<GameViewProps<never>>,
};
