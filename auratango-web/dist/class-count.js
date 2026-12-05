// One localized count phrase for offer labels and accessible names.
function classCountPhrase(count,language=state.lang){
 const n=Number(count),locale=['en','pl','ru','uk'].includes(language)?language:'en';
 const category=new Intl.PluralRules(locale).select(n);
 const words={en:{one:'class',other:'classes'},pl:{one:'zajęcie',few:'zajęcia',many:'zajęć',other:'zajęcia'},ru:{one:'занятие',few:'занятия',many:'занятий',other:'занятия'},uk:{one:'заняття',few:'заняття',many:'занять',other:'заняття'}};
 return `${n} ${words[locale][category]||words[locale].other}`;
}
