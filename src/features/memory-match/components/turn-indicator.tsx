import { memo } from "react";
import { FiTarget } from "react-icons/fi";

interface TurnIndicatorProps {
	isMyTurn: boolean;
	opponentName: string;
	/** The other player has closed the game (see useOpponentOffline). */
	opponentOffline: boolean;
}

function TurnIndicatorComponent({ isMyTurn, opponentName, opponentOffline }: TurnIndicatorProps) {
	return (
		<div
			className={`mt-2 sm:mt-3 p-1.5 sm:p-2 rounded-lg text-center border ${
				isMyTurn ? "bg-success-muted border-(--success)/20" : "bg-bg-tertiary border-transparent"
			}`}
			role='status'
			data-status
		>
			{isMyTurn ?
				<p className='text-xs sm:text-sm font-bold text-success inline-flex items-center gap-1.5'>
					<FiTarget className='w-3 h-3 sm:w-4 sm:h-4' />
					It&apos;s your turn!
				</p>
			:	<p className='text-xs sm:text-sm font-medium text-text-secondary'>
					{opponentOffline ?
						`${opponentName} left the game. Waiting for them to come back…`
					:	`Waiting for ${opponentName}…`}
				</p>
			}
		</div>
	);
}

export const TurnIndicator = memo(TurnIndicatorComponent);
