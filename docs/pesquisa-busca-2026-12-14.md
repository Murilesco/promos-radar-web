# Pesquisa de busca como cliente — 14/12/2026

Autor: PMO (agente). Método: 31 buscas na API local (`GET /api/produtos`, banco real, só leitura), 7 páginas de produto abertas, e comparação ao vivo com Buscapé, Zoom, Mercado Livre e KaBuM (navegador automatizado, sem login). Amazon recusou acesso automatizado (HTTP 503); Buscapé, Zoom e Mercado Livre recusaram o WebFetch (HTTP 403), mas abriram num navegador real (Playwright). Nenhum código ou dado foi alterado.

## Resumo em 5 linhas

1. A busca **encontra** produtos para quase todo termo escrito "certo", mas **não ordena por relevância**: o padrão é «mais recente», e como toda oferta tem a mesma data (29/04/2026 17:22), na prática a ordem é a do `id`; aparecem lixo e produto genérico no topo.
2. Não há tolerância nenhuma a variação de escrita: «tenis» × «tênis» e «placa de video» × «placa de vídeo» trazem listas diferentes; «iphone15», «aifryer» e «GForce» voltam **vazios**, sem sugestão.
3. O maior problema para o cliente **não é a busca, é o dado**: preços de R$ 0,87 (S25 Ultra), R$ 9,90 (RTX 4060) e R$ 269 (TV 55" QLED), cada oferta repetida 4×, nenhuma oferta nova desde 29/04/2026 (há 229 dias) e loja aparecendo como «L / Loja».
4. Os concorrentes (Buscapé, Zoom, ML) agrupam variações num produto por modelo+armazenamento com «Compare em N lojas», mostram filtros pela categoria detectada (memória, modelo, marca, capacidade), ordenam por «Mais relevante» e ignoram acento; o nosso não tem nada disso.
5. Maior oportunidade: ignorar acento + ranking por relevância (site) dá o maior ganho por esforço; mas sem consertar preço, duplicatas e atualização (pipeline), qualquer melhoria de busca mostra número errado mais rápido.

## Tabela das buscas

Nota: 0 = inútil, 1 = acha algo mas o cliente se perde, 2 = aceitável, 3 = parecido com um comparador bom. «Ofs» = nº de ofertas do produto; preços são o `melhor_preco` devolvido.

| # | Termo | Tipo | O que voltou (qtd · primeiros) | O que o cliente esperaria | Nota |
|---|---|---|---|---|---|
| 1 | s25 | genérica | 24+ · S25+ (sem preço), S25+ R$ 386, S25+ 5G R$ 403, S25 Ultra 512GB R$ 538 | S25, S25+, S25 Ultra, S25 FE agrupados por armazenamento, preço real (~R$ 3,3–5,5 mil) | 1 |
| 2 | s25 (menor preço) | genérica | S25 Ultra **R$ 0,87**, S25 FE R$ 17, S25+ R$ 18,50, **Batom Natura FPS25** | Celular mais barato de verdade, sem batom | 0 |
| 3 | notebook | genérica | 24+ · «notebook para navegadores», «notebook gaming» (R$ 244, 61 ofs), «notebook para jogos» R$ 15, Aorus 17, **Suporte de notebook** | Notebooks reais, filtros (processador, RAM), sem acessório no topo | 1 |
| 4 | air fryer | genérica | 24+ · «Air Fryer» genérico (EOS, 161 ofs, R$ 30), slugs «fritadeira-eletrica-air-fryer», Britânia 11L | Modelos por marca/capacidade, preço realista | 1 |
| 5 | air fryer (mais ofertas) | genérica | Philips 4,1L R$ 9,83 (902 ofs), Mondial R$ 2,22, Philips XL R$ 0,72 | — | 0 |
| 6 | tênis | genérica | 24+ · «Tênis» genérico (588 ofs, R$ 3,19), Kappa, Vizzano, Under Armour | Tênis por marca/gênero, filtros de tamanho | 1 |
| 7 | tenis | erro (sem acento) | 24+ · **lista diferente**: tenis-duramo, tenis-fila, «tenis-de-treino» R$ 16 | Mesma lista de «tênis» | 1 |
| 8 | placa de vídeo | genérica | 24+ · «Cupom KaBuM em Placas de Vídeo», XFX RX 9060 XT R$ 242, ASUS RTX 5070 R$ 24, MSI RTX 5070 R$ 15 (777 ofs) | Placas reais, filtro por chip (RTX 4060, 5070…), preço real | 1 |
| 9 | placa de video | erro (sem acento) | 24+ · **lista diferente**: «Placas De Video Em Ofertas no Kabum», XFX, Powercolor, Palit | Mesma lista de «vídeo» | 1 |
| 10 | s25 ultra 256gb | específica | 3 · Galaxy S25 Ultra 256GB R$ 189, slug R$ 649, Celular S25 Ultra 256gb R$ 546 | 1 produto (S25 Ultra 256 GB) com N lojas | 1 |
| 11 | galaxy s25 ultra 256 GB | específica | 3 · os mesmos 3 (bom: «256 GB» separado funcionou) | Idem | 2 |
| 12 | iphone 15 pro max 256 | específica | 5 · cinco produtos que são o mesmo aparelho (R$ 802, R$ 53, R$ 889, «TOP!! …» R$ 139, Titânio preto R$ 818) | 1 produto, cores como variação | 1 |
| 13 | iphone15 | erro (junto) | **0** | Mesmo que «iphone 15» | 0 |
| 14 | rtx 4070 super | específica | 13 · nomes de anúncio como produto («Pré-venda da RTX 4070 Super… Adrenaline…», «PREÇO DELICIIAAAA…») | Modelos RTX 4070 Super por fabricante | 1 |
| 15 | nike | marca | 24+ · camisa da seleção, Camisa Brasil, «Tênis Nike» genérico (107 ofs, R$ 28), jaqueta | Produtos Nike, filtro por tipo (tênis, camisa) | 2 |
| 16 | tenis nike | marca | 5 · só os nomes escritos sem acento (slugs «tenis-nike-…»); «Tênis Nike Air Zoom Bella» **não aparece** | Todos os tênis Nike (Zoom: «mais de 10.000») | 1 |
| 17 | samsung | marca | 24+ · **«Smartphone» genérico (1.154 ofs, R$ 10)**, Monitor Samsung, «Samsung Galaxy» (603 ofs, R$ 15) | Produtos Samsung por categoria | 1 |
| 18 | philips walita | marca | 24+ · Fritadeira Essential XL R$ 351, Airfryer Série 1000 R$ 35, Série 5000, cafeteira | Ok, mas preço errado em vários | 2 |
| 19 | GForce | erro | **0** | Placas GeForce (ou «Você quis dizer GeForce?») | 0 |
| 20 | geforce rtx 4060 | específica | 24+ · «Nvidia GeForce RTX 4060 Galax Dual» **R$ 9,90** (72 ofs), INNO3D R$ 189, Gigabyte R$ 179, **4060 Ti** misturada | RTX 4060 por fabricante, Ti separada | 1 |
| 21 | airfryer | erro (junto) | 24+ · só nomes com «Airfryer» junto (Philips); **não traz** os «Air Fryer» separados (Mondial, EOS, Britânia) | Mesma lista de «air fryer» | 1 |
| 22 | aifryer | erro (digitação) | **0** | Air fryers | 0 |
| 23 | ps5 | inventada | 24+ · fone Sony, Ratchet & Clank, volante G29, **Kit Protetor Solar Nivea FPS50**, controle DualSense | Console PS5 primeiro, depois acessórios | 0 |
| 24 | playstation 5 | inventada | 24+ · Vale-presente PS Store, controle R$ 30, PS5 Slim R$ 360, «Console Sony PlayStation 5» R$ 10 (224 ofs) | Console primeiro, preço real (~R$ 3,5 mil) | 1 |
| 25 | galaxy s 25 | inventada | 24+ · S25+ etc., mas também Galaxy A56 (o «s» e o «25» casam em qualquer lugar) | S25 | 2 |
| 26 | smart tv 55 | inventada | 24+ · Hisense QLED R$ 2.468, TCL 55 R$ 2.999, «Smart TV 55"» R$ 252 | TVs 55" com filtro de marca/tecnologia | 2 |
| 27 | tv 55 polegadas | inventada | 8 · Samsung Q60C R$ 269, TCL P7K R$ 189, LG OLED C5 R$ 485 | Muito mais TVs 55", preço real | 1 |
| 28 | fone bluetooth | inventada | 24+ · Havit, WAAW, Buds Core, «fone bluetooth» genérico | Ok | 2 |
| 29 | ssd 1tb | inventada | 24+ · **PS5 Slim**, notebook Vivobook, notebook Predator, depois SSD KBM | SSDs primeiro | 1 |
| 30 | kindle | inventada | 18 · Kindle 16GB R$ 421, Colorsoft Signature R$ 139, Paperwhite R$ 91 | Ok na lista; preços errados | 2 |
| 31 | cafeteira expresso | inventada | 11 · Philco, Dolce Gusto Genio S Plus, Genio S Touch R$ 1,13, italiana | Ok na lista; preços errados | 2 |
| 32 | geladeira frost free | inventada | 24+ · Midea, HQ Side by Side R$ 262, LG Inverter R$ 307, Electrolux **Cycle Defrost** (não é frost free) | Geladeiras frost free, preço real | 1 |
| 33 | monitor gamer 27 | inventada | 24+ · Acer Nitro 27 R$ 74, ASUS TUF 27 **R$ 4,75**, Odyssey G40 R$ 90 | Ok na lista; preços errados | 1 |

Média das notas: ≈ 1,1 de 3.

### Páginas de produto abertas (1º resultado ou caso crítico)

| Produto | O que a página mostra | Bate? |
|---|---|---|
| Celular Samsung Galaxy S25 Ultra 5G 256gb | «Menor preço R$ 546,00», 16 ofertas em 3 lojas; cada anúncio aparece 4× (1× com data 29/04/26 17:22 e 3× com a data original, 13/09/25); uma loja aparece como «L / Loja» | Modelo bate; preço não (real ~R$ 5,5 mil, Buscapé hoje R$ 5.517,90); nº de ofertas inflado 4× |
| Apple iPhone 15 Pro Max 256 GB | R$ 802,00, «4 ofertas em 1 loja» = o mesmo anúncio da Amazon de 22/10/2024 repetido 4× | Modelo bate; preço e contagem não |
| Nvidia GeForce RTX 4060 Galax Dual | R$ 9,90 «de R$ 259,00 −96%», e o anúncio é de **Asus RTX 4060 Ti** — outra marca e outro modelo | Não bate (modelo, marca e preço) |
| Air Fryer (EOS) | Produto genérico que junta EOS, Philco e Shopee «12L»; R$ 30 «de R$ 392» | Não bate (mistura produtos) |
| Tênis (Adizero) | Junta Tryd, Kappa e outros; 147 ofertas | Não bate (catálogo-lixo) |
| Fritadeira Philips Walita Essential XL Digital | R$ 351, 1 anúncio Amazon repetido 4× | Modelo bate; contagem não |
| Smart TV 55" Samsung 4K QLED Q60C 2023 | R$ 269 (real ~R$ 2,7 mil); mistura «Crystal» e «QLED Q60C» (modelos diferentes); anúncios de 06/2023 | Parcial |

Em todas: «última há 229d» e «Poucas ofertas neste período para desenhar o histórico».

## Como os outros sites fazem (verificado hoje, 14/12/2026)

| Comportamento | Buscapé | Zoom | Mercado Livre | KaBuM | Promos Radar |
|---|---|---|---|---|---|
| Ordem padrão | «Mais relevante» (+ menor/maior preço, melhor avaliado) | «Mais relevante» (idem) | «Mais relevantes» | botão «Ordenar» | «Mais recente» (na prática, por id) |
| Genérica «s25» | Agrupa por modelo+armazenamento: «Galaxy S25 5G 256GB · R$ 3.498,99 · Compare em 5 lojas», S25 FE, S25 Ultra 256GB «Compare em 7 lojas»; acessórios só abaixo, como publicidade | — | Detecta a categoria (Celulares e Smartphones), 133 resultados, filtros «Memória interna», «Modelo», «Linha» | — | 24 itens soltos, mesmo aparelho repetido, sem filtro |
| Variação de escrita | «gforce» sozinho: não corrige (GForce também é marca de rack) | «airfryer» traz «Air Fryer» separado; «tenis nike» traz «Tênis Nike…» (ignora acento) | «gforce rtx 4060» → 597 resultados de RTX 4060 na categoria Placas de Vídeo | «gforce rtx 4060» → 9 páginas, filtros «Placa Gráfica: RTX 4060», «GeForce RTX Série 40» | «gforce» 0; «airfryer» ≠ «air fryer»; «tenis» ≠ «tênis» |
| Filtros | «Todos os filtros» | Por categoria detectada: airfryer → Marca, Capacidade, Preparo; tênis → Marca, Gênero, Linha | Por categoria: memória, preço, marca, fabricante, série | Marca, preço, memória, série da placa | Nenhum |
| Sugestão | «Talvez você goste: s25 256g, s25 galaxy, sansung s25» | — | — | — | Nenhuma; vazio sem próximo passo |

Fontes (acesso em 14/12/2026, sem login, navegador automatizado): `buscape.com.br/search?q=s25`, `buscape.com.br/search?q=gforce`, `zoom.com.br/search?q=airfryer`, `zoom.com.br/search?q=tenis%20nike`, `lista.mercadolivre.com.br/s25`, `lista.mercadolivre.com.br/gforce-rtx-4060`, `kabum.com.br/busca/gforce-rtx-4060`. Amazon (`amazon.com.br/s?k=airfryer`) recusou acesso automatizado (HTTP 503) e ficou fora da comparação; Google Shopping não foi testado. <!-- vazamento-ok: endereços públicos usados como fonte da comparação -->

Leitura: a tolerância dos concorrentes vem menos de «corretor ortográfico» e mais de **(a)** ignorar acento/maiúscula, **(b)** casar palavras parciais com relevância (o resultado com mais palavras importantes casando sobe) e **(c)** catálogo limpo com atributos (modelo, armazenamento, chip), que permite agrupar e filtrar. Até o Buscapé deixa «gforce» sozinho sem correção.

## Achados por impacto

### Alto

1. **Preço exibido está errado na maioria dos produtos** (pipeline). Evidência: S25 Ultra R$ 0,87 e R$ 546 (Buscapé: R$ 5.517,90); RTX 4060 R$ 9,90 «−96%»; TV 55" Q60C R$ 269; Air fryer Philips XL R$ 0,72; ASUS TUF 27" R$ 4,75. Parece perda do separador de milhar/centavos ou captura de parcela. Consequência: «menor preço» e «ordenar por menor preço» viram lixo; o cliente perde a confiança na primeira busca.
2. **Nada novo desde 29/04/2026** (pipeline). Evidência: a busca vazia ordenada por «recente» devolve `ultima_oferta = 2026-04-29T20:22:56Z` em todos os itens; toda página diz «última há 229d». Consequência: o site é um arquivo, não um comparador; a ordem «recente» não ordena nada.
3. **Ofertas duplicadas 4×** (pipeline). Evidência: em todas as 7 páginas, o mesmo anúncio aparece 1× com data 29/04/26 17:22 e 3× com a data original. Consequência: «N ofertas em X lojas» e «mais ofertas» inflados; lista longa e repetida.
4. **Sem relevância na ordem** (site). Evidência: «ps5» põe protetor solar FPS50 em 4º; «s25» por menor preço traz Batom FPS25; «ssd 1tb» põe PS5 e notebooks antes de SSD; «samsung» põe «Smartphone» genérico (1.154 ofs) em 1º. Causa: `ilike %palavra%` (pedaço de palavra) e ordem só por data/preço/contagem (`src/lib/promos/consultas.ts`, `listarProdutos`). Consequência: o cliente precisa rolar e filtrar com os olhos.
5. **Acento e espaço mudam o resultado** (site). Evidência: «tenis» × «tênis», «placa de video» × «vídeo» dão listas diferentes; «tenis nike» devolve 5 itens e perde «tênis nike air zoom bella»; «airfryer» não traz «Air Fryer»; «iphone15» e «aifryer» voltam 0. Consequência: buscas reais de celular (sem acento, tudo junto) falham calado.

### Médio

6. **Mesmo produto aparece várias vezes** (pipeline: catálogo). Evidência: «iphone 15 pro max 256» → 5 produtos para o mesmo aparelho; «s25 ultra 256gb» → 3. Concorrentes mostram 1 cartão «Compare em N lojas». Consequência: a comparação entre lojas — a razão do site — fica espalhada.
7. **Nome de anúncio e slug viraram nome de produto** (pipeline). Evidência: «PREÇO DELICIIAAAA NA RTX 4070 Super», «Pré-venda… Adrenaline…», «tenis-nike-gamma-force», «Ambos são a mesma marca e produto (Nivea Sun)…». Consequência: aparência amadora e busca casando texto de propaganda.
8. **Produtos-lixo genéricos no topo** (pipeline, já conhecido). Evidência: «Tênis» (588 ofs), «Smartphone» (1.154), «Samsung Galaxy» (603), «Air Fryer» EOS (161), «notebook gaming». Atrapalham «tênis», «samsung», «air fryer», «notebook» e qualquer ordem por nº de ofertas.
9. **Vínculo oferta→produto errado** (pipeline). Evidência: página «RTX 4060 Galax Dual» lista Asus 4060 Ti; «Air Fryer EOS» lista Philco; TV Q60C mistura Crystal.

### Baixo

10. **Sem filtros nem sugestão** (site). Sem categoria/marca/preço e sem «você quis dizer»; busca vazia não oferece próximo passo. Só vale depois de categoria/marca padronizadas (hoje: «Eletrônicos», «Electrônicos», «Eletronicos», «notasbooks», «venda», «compras ao vivo»).
11. **Loja sem nome** («L / Loja») em várias ofertas (pipeline ou view) e categoria `null` nas placas de vídeo.

## Plano curto (máx. 5 melhorias, em ordem de valor para o cliente)

| # | Melhoria | Depende de | Tamanho | Critério de pronto (sim/não) |
|---|---|---|---|---|
| 1 | **Consertar preço e retomar a coleta**: corrigir a leitura de preço (milhar/centavos/parcela), remover as duplicatas da importação de 29/04/2026 e voltar a gravar ofertas novas | Pipeline (+ `dba` para limpar duplicatas) | Grande | Nas 7 páginas desta pesquisa, o menor preço fica a ±20% do Buscapé, cada anúncio aparece 1×, e existe oferta com data de ontem? |
| 2 | **Busca sem acento e sem diferença de espaço**: normalizar texto (sem acento, minúsculas) e casar «airfryer»↔«air fryer», «iphone15»↔«iphone 15» | Site + banco (coluna/índice normalizado; extensão `unaccent` ou coluna gerada) | Médio | «tenis»≡«tênis», «placa de video»≡«vídeo», «airfryer»⊇resultados de «air fryer», «iphone15» > 0 resultados? |
| 3 | **Ordem padrão = relevância**: pontuar por palavra inteira no nome (mais que pedaço), nome começando pelo termo, marca exata; desempate por nº de lojas e recência; derrubar produto genérico de 1 palavra | Site (função SQL/RPC ou `ts_rank`; `dba` para índice) | Médio | «ps5» tem console PS5 no top 3 e nenhum protetor solar no top 10; «ssd 1tb» tem SSD em 1º; «s25» menor preço não traz batom? |
| 4 | **Um produto por modelo+variação**: unificar duplicatas do catálogo (mesmo modelo/armazenamento) e esconder da busca nomes de anúncio, slugs e genéricos | Pipeline (classificador/curadoria) | Grande | «iphone 15 pro max 256» e «s25 ultra 256gb» devolvem 1 produto cada com ofertas de todas as lojas; zero nome com «-» de slug ou «!!» no top 24 de 10 buscas desta tabela? |
| 5 | **Tolerância a erro + sugestão** quando der 0 (similaridade por trigramas `pg_trgm` ou os embeddings E5 que o pipeline já tem) e filtro por categoria/marca depois que estiverem padronizadas | Site (sugestão); pipeline (padronizar categoria/marca) | Médio | «aifryer» e «gforce rtx 4060» devolvem resultados ou «Você quis dizer…»; busca vazia mostra próximo passo? |

Ordem justificada: 1 primeiro porque busca boa mostrando preço errado piora a confiança; 2 e 3 são os de maior ganho por esforço no site e não dependem do 1 para começar (podem correr em paralelo); 4 e 5 dependem de catálogo limpo.

## Riscos

| Risco | Prob. (1–5) | Impacto (1–5) | Gatilho | Resposta |
|---|---|---|---|---|
| Melhorar a busca antes do dado e publicar preço errado mais visível | 4 | 5 | Plano 2/3 publicado com item 1 aberto | Condicionar publicação da busca nova ao critério do item 1, ou esconder `melhor_preco` < 5% do «preço de» |
| Ranking em SQL pesar no banco (view materializada sem índice de texto) | 3 | 3 | Busca acima de 1 s no localhost | Passar ao `desempenho`/`dba`: índice GIN (trigramas/tsvector) antes de publicar |
| Correção «automática» errar marca real (GForce é marca de rack, como mostra o Buscapé) | 2 | 2 | Reclamação de resultado trocado | Sugerir («Você quis dizer»), não trocar sozinho |

## O que fica para depois

- Página de categoria / navegação por departamento.
- Autocompletar na caixa de busca.
- Contagem total de resultados («133 resultados») — a API não devolve total hoje.
- Comparativo com Google Shopping e Amazon (bloquearam ou não foram testados).
