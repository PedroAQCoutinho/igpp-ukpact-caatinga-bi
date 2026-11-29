# Protótipo do BI v2 (29/11/2026), em revisão

Ideia de Pedro, de 29/11: refazer o BI em uma página só, com um construtor de mapa que junta a aba 4 (variáveis contínuas) e a aba de APLs (variáveis discretas). Ficam os cards das duas abas e as barras por tipologia. Saem as abas 1–3, o console SQL e as tabelas.

**Publicado em:** artifact "Protótipo BI Caatinga v2" (claude.ai), sem mexer no protótipo v1.

**Para abrir localmente:** os arquivos `data.json`, `geo.json` e `imoveis_simulados.json` são os mesmos de `prototipo/`. Copie-os para esta pasta.

## Estrutura

1. **Recorte de municípios:** Todos, condições ou escolher municípios.
2. **Filtros de imóvel:** salvaguardas, tipologia, aridez, risco, uso e área degradada.
3. **O que o mapa mostra:**
   - **Contínuo:** nº de imóveis, área potencialmente degradada (com os filtros) ou qualquer variável numérica, com classificação e paleta;
   - **Categórico: APLs:** árvore de setores e APLs isolados; cor por subgrupo (Setor Produtivo), por APL ou única.
4. **Hachura,** com a conta recorte × hachura.
5. **Pontos:** da mesma cadeia dos APLs, escolhidos por busca, e cidades polo. Cor dentro/fora ou por classe A–D.

**Painel fixo:** cards de imóveis (funil), cards de APL e pontos, barras por tipologia, mapa com legenda e tabela de pontos recolhida.

## Decisões assumidas

Pedro não respondeu às perguntas de 29/11 e pediu o protótipo. Assumi:

- console SQL fora;
- tabela de pontos recolhida em "Ver pontos no mapa";
- APLs também no recorte, como condição "Tem APL…".
