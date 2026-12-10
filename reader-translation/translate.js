import {BatchTranslator, TranslatorBacking} from './vendor/translator.js';

class LogosTranslationModels extends TranslatorBacking {
  async loadModelRegistery() {
    return [
      {from: 'en', to: 'pt'},
      {from: 'pt', to: 'en'},
      {from: 'fr', to: 'en'}
    ];
  }

  async loadTranslationModel({from, to}) {
    const modelDirectory = new URL(`models/${from}${to}/`, import.meta.url);
    const load = async name => {
      const response = await fetch(new URL(name + '.gz', modelDirectory));
      if (!response.ok || !response.body) throw Error('Translation model unavailable');
      return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    };
    const [model, shortlist, vocab] = await Promise.all(['model', 'lex', 'vocab'].map(load));
    return {model, shortlist, vocabs: [vocab]};
  }
}

const translator = new BatchTranslator(
  {workers: 1, batchSize: 2},
  new LogosTranslationModels({pivotLanguage: 'en'})
);

export function discardQueuedTranslations(view) {
  translator.remove(request => request.view !== view);
}

export async function translatePage(text, from, to, view) {
  const result = await translator.translate({text, from, to, view});
  const translated = result.target.text.trim();
  if (!translated) throw Error('Empty translation');
  return translated;
}
