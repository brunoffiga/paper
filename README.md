# contradado.com.br

Site de publicação única: o logo da Contradado e o artigo completo, aberto direto num leitor de PDF.
Estático, sem build, sem backend, sem analytics, sem cookies.

> Figueiredo, B.F. (2026), "Governing incompleteness: coordinative adequacy and the limits of computational observation", *Kybernetes*, Emerald Publishing Limited. DOI 10.1108/K-06-2026-1700.

## Estrutura

Tudo o que vai ao ar está em `docs/`. Este README fica fora do site publicado.

```
docs/
  index.html                     página única: metadados (Highwire/Google Scholar, Dublin Core, Open Graph), JSON-LD, interface
  governing-incompleteness.pdf   o artigo (URL pública estável: /governing-incompleteness.pdf)
  404.html                       página de erro mínima
  assets/css/site.css            visual
  assets/js/app.js               leitor: PDF.js + controles, busca, zoom, teclado, toque
  assets/js/boot.js              rede de segurança: mostra o link do PDF se o leitor não iniciar
  assets/vendor/pdfjs/           PDF.js 5.7.284 (build legacy), hospedado localmente, com a LICENSE original
  assets/img/                    logo, ícones, imagem de pré-visualização (og.png)
  favicon.ico  robots.txt  sitemap.xml  llms.txt  CNAME  .nojekyll
```

Caminhos no HTML, JS e CSS são relativos. Só os metadados, o `sitemap.xml`, o `robots.txt` e o `llms.txt` usam a URL absoluta `https://contradado.com.br/`. A `404.html` usa caminhos a partir da raiz (`/assets/...`), porque é servida em qualquer endereço inexistente.

## Decisões técnicas

- **PDF.js hospedado no próprio site** em vez do visualizador nativo do navegador: comportamento igual em desktop e celular (o iPhone não incorpora PDF de forma utilizável), texto selecionável e pesquisável, sem plugin e sem CDN.
- **Arquivos do PDF.js com extensão `.js`** (na distribuição original são `.mjs`). O conteúdo é o mesmo; a troca evita servidores locais que entregam `.mjs` com o tipo errado.
- **O PDF não foi alterado no conteúdo.** Só os metadados internos (título, autor, assunto, palavras-chave) foram corrigidos por atualização incremental: os bytes originais continuam intactos no início do arquivo e as 12 páginas renderizam idênticas. Antes, o título interno era `K-06-2026-1700_proof 1..12`, que apareceria na aba do navegador e nos resultados de busca.
- **Segurança:** Content-Security-Policy via `<meta>` restringe scripts, estilos e conexões ao próprio domínio. Nenhum recurso externo é carregado.
- **Mobile:** leitura em largura total, pinça e toque duplo para zoom, toque simples mostra ou esconde a barra de páginas, que também se recolhe ao rolar para baixo. Limite de tamanho de canvas ajustado para iOS/Android.
- **Acessibilidade:** controles com rótulo e foco visível, teclado completo, `prefers-reduced-motion` respeitado; sem JavaScript, o link direto do PDF continua funcionando.
- **Atalhos:** `Ctrl/⌘+F` ou `/` busca · `+` `-` zoom · `1` tamanho de leitura · `2` ajustar à largura · `0` ajustar à página · `n` `p` ou `→` `←` página · `f` tela cheia · `Esc` fecha. Links do tipo `contradado.com.br/#page=5` abrem direto na página.
- **Datas:** o PDF não traz data de publicação online, volume nem fascículo; por isso os metadados usam só o ano (2026). Quando houver esses dados, acrescente `citation_online_date`, `citation_volume`, `citation_issue` no `index.html` e ajuste `datePublished` no JSON-LD.

## Testar localmente no VS Code

O site precisa ser servido por HTTP. Abrir o `index.html` com duplo clique (`file://`) não funciona, porque o navegador bloqueia módulos JavaScript fora de um servidor.

1. Abra a pasta do repositório no VS Code (*File → Open Folder*).
2. Abra o terminal integrado (*Terminal → New Terminal*) e rode **um** dos comandos:

   ```
   npx serve docs                    # com Node.js instalado
   python3 -m http.server 8000 -d docs   # com Python (no Windows: py -m http.server 8000 -d docs)
   ```

3. Abra o endereço que aparecer (`http://localhost:3000` com `serve`, `http://localhost:8000` com Python). `Ctrl+C` no terminal encerra o servidor.

Alternativa: extensão **Live Server**. Clique com o botão direito em `docs/index.html` → *Open with Live Server*. Funciona, mas o console mostra um aviso de "Content Security Policy": é o script de recarregamento automático que a extensão injeta, bloqueado pela política de segurança do site. Esse aviso não existe em produção.

**O que conferir:** o PDF aparece sem tela intermediária; zoom, ajustes, troca de página, busca (`Ctrl+F`), tela cheia, download e abrir em nova aba. Com `F12` → *Toggle device toolbar* dá para simular celular, e o console deve ficar sem erros. Para testar num celular de verdade na mesma rede Wi-Fi, use o endereço "Network" que o `npx serve` mostra.

Localmente, `canonical` e metadados apontam para `https://contradado.com.br/`. É o esperado.

## Publicar no GitHub Pages

1. O conteúdo deste repositório vai na branch `main`.
2. *Settings → Pages → Build and deployment*: **Source** = *Deploy from a branch*; **Branch** = `main`, pasta **`/docs`** → *Save*.
3. Em **Custom domain**, informe `contradado.com.br` → *Save* (o arquivo `docs/CNAME` já contém o domínio).
4. Depois que o DNS estiver certo e o GitHub mostrar "DNS check successful", marque **Enforce HTTPS**. O certificado pode levar de minutos até 24 h.

Recomendado: verificar o domínio na conta do GitHub (*Settings* do perfil → *Pages* → *Add a domain*), que pede um registro TXT. Isso impede que outra conta use o domínio.

## DNS no Registro.br (manual)

No painel do domínio, em DNS (com os servidores DNS do Registro.br em uso), edite a zona e crie:

| Tipo  | Nome  | Valor |
|-------|-------|-------|
| A     | (vazio) | 185.199.108.153 |
| A     | (vazio) | 185.199.109.153 |
| A     | (vazio) | 185.199.110.153 |
| A     | (vazio) | 185.199.111.153 |
| AAAA  | (vazio) | 2606:50c0:8000::153 |
| AAAA  | (vazio) | 2606:50c0:8001::153 |
| AAAA  | (vazio) | 2606:50c0:8002::153 |
| AAAA  | (vazio) | 2606:50c0:8003::153 |
| CNAME | www   | brunoffiga.github.io |

Remova registros A/AAAA antigos do domínio raiz, se houver. Os valores seguem a documentação do GitHub Pages ("Managing a custom domain for your GitHub Pages site"). A propagação pode levar até 24 h. O GitHub redireciona `www.contradado.com.br` para `contradado.com.br` automaticamente.

## Trocar o PDF numa atualização futura

1. Substitua `docs/governing-incompleteness.pdf` mantendo **o mesmo nome**, para a URL pública e o `citation_pdf_url` continuarem válidos.
2. Atualize o `lastmod` em `docs/sitemap.xml`.
3. Se título, autores, resumo, palavras-chave, DOI ou datas mudarem, atualize o `<head>` de `docs/index.html` (blocos `citation_*`, `DC.*`, Open Graph e JSON-LD) e o `docs/llms.txt`.
4. Confira o título interno do novo PDF (propriedades do documento). Se vier um código em vez do título do artigo, corrija os metadados antes de publicar.
5. O número de páginas é lido do PDF; o JavaScript não precisa de ajuste.

## Indexação

A configuração técnica está pronta: `robots.txt` liberado para todos os buscadores e agentes, `sitemap.xml`, metadados acadêmicos e JSON-LD. Isso **não** significa que o artigo já esteja indexado. Depois de publicar, cadastre o domínio no Google Search Console e envie `https://contradado.com.br/sitemap.xml` (opcionalmente, também no Bing Webmaster Tools). O Google Scholar indexa por conta própria e pode levar semanas.
