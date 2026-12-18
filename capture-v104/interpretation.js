// Adapted from the V10.1/V10.3 local rules. No AI service or simulated inference.
import {allActions} from './model.js';
export function splitIntentions(text){return text.split(/[;\n]|\s+and\s+/i).map(s=>s.trim().replace(/^I\s+(?:need|want|plan)\s+to\s+/i,'')).filter(Boolean)}
const words=s=>s.toLowerCase().replace(/(?:ing|ed|s)\b/g,'').match(/[\p{L}\p{N}]+/gu)||[];
export function matchRecords(doc,text){const terms=words(text).filter(t=>!['i','have','the','a','to','my','today','finish','complet','updat','want'].includes(t));return allActions(doc).map(x=>({record:x,score:words(x.title).filter(w=>terms.includes(w)).length})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3)}
export function interpret(doc,text){const matches=matchRecords(doc,text),complete=/\b(finished|completed|done|wrapped up)\b/i.test(text);return {matches,complete,ambiguous:matches.length>1&&matches[0].score===matches[1].score,explicitTimeframe:(text.match(/\b(?:in|until|by|before)\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|next month|tomorrow|today)\b/ig)||[]),parts:splitIntentions(text)}}
