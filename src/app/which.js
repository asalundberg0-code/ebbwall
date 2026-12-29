// The campaign in use, with the real battles joined to it: Battle.field for the fights you watch, resolve for the others.
import { Campaign, parts } from '../sim/campaign.js';
import { Battle } from '../sim/battle.js';
import { resolve } from '../sim/quick.js';
parts.Battle = Battle;
parts.resolve = resolve;
export { Campaign, parts };
