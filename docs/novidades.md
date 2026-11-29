# Novidades do BI Caatinga

Mudanças feitas a partir dos feedbacks, explicadas para quem usa o BI. As mais recentes ficam no topo.
Cada item é escrito depois da aprovação de Pedro e liga para as issues atendidas.

<!-- Modelo:
## AAAA-MM-DD
- **O que mudou:** agora dá para … (aba X). Pedido em #12.
-->

## 2026-11-29
- **BI v2, em uma página só (ainda não publicado):** em vez de abas, uma única tela. À esquerda, você monta o mapa em 5 passos: (1) quais municípios entram, (2) quais imóveis contam, (3) o que o mapa pinta — números (nº de imóveis, área potencialmente degradada ou outra variável) ou os APLs, por setor ou APL a APL, (4) uma hachura opcional, com a conta de quantos municípios coincidem, e (5) os pontos das entrevistas e as cidades polo dos APLs. À direita ficam, sempre à vista, os cards, as barras por tipologia, o mapa e a tabela de pontos.
- **Perguntas sim/não mais simples:** condições como "Tem APL — apicultura?" não pedem mais operador nem valor: escolher já quer dizer "sim".
- **Cidade polo no mapa:** losango preto no município polo de cada APL marcado. Hoje 119 dos 142 APLs da base têm a cidade polo reconhecida; o BI avisa quando falta.
- O BI atual (com abas) continua igual. O v2 fica em `/v2/` e só vai ao ar quando Pedro mandar. Pedido na issue #5.

## 2026-11-26
- **Pontos das entrevistas com busca:** em todos os mapas, o botão dos arranjos abre uma lista com busca ("mel", "SAF"…) para escolher um ou mais pontos. A escolha vale para todos os mapas.
- **Composição da seleção (aba 4):** ao lado do mapa, duas barras mostram como os imóveis e a área potencialmente degradada se dividem por tipologia e pelos três agrupamentos. Passando o mouse aparecem a área média e a degradada média.
- **Dicionário dos pontos (aba 4):** ao lado da legenda, o que significa cada classe (A–D) e quantos pontos escolhidos aparecem no mapa.
- **APLs × pontos (aba 4, seção 5):** escolha um setor de APL, por exemplo apicultura, e veja quantos arranjos da mesma cadeia estão nos municípios desse APL. Substitui a lista de APLs.
- **Hachura com conta automática:** a aba 4 ganhou hachura. Em todos os mapas com hachura aparece quantos municípios estão no recorte, na hachura, nos dois e só em um deles.
- Também em 25/11: diagramas "Como foi classificado", tema claro/escuro, página centralizada, zoom nos mapas e linhas de UF.

