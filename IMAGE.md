# Imagens da Biblioteca

As imagens do catálogo são arquivos estáticos do frontend e aparecem **somente no painel de detalhes**, depois que um registro é selecionado. Os cartões da lista não exibem imagens.

## Local e padrão do nome

No frontend principal, adicione cada arquivo em:

```text
frontend/public/assets/compendio/<colecao>/<id>.<extensao>
```

O nome `<id>` deve corresponder exatamente à chave do registro retornado pela API para aquela coleção — não ao nome visível do registro. São aceitas as extensões `.webp`, `.png`, `.jpg` e `.jpeg`, sempre em minúsculas. Se mais de uma versão do mesmo arquivo existir, a interface usa a primeira encontrada nesta ordem: WebP, PNG, JPG e JPEG.

| Conteúdo | `<colecao>` | Exemplo de caminho |
| --- | --- | --- |
| Raças | `racas` | `frontend/public/assets/compendio/racas/<id-da-raca>.<extensao>` |
| Classes | `classes` | `frontend/public/assets/compendio/classes/<id-da-classe>.<extensao>` |
| Origens | `origens` | `frontend/public/assets/compendio/origens/<id-da-origem>.<extensao>` |
| Poderes | `elementos` | `frontend/public/assets/compendio/elementos/<id-do-poder>.<extensao>` |
| Itens | `itens` | `frontend/public/assets/compendio/itens/<id-do-item>.<extensao>` |
| Relíquias | `reliquias` | `frontend/public/assets/compendio/reliquias/<id-da-reliquia>.<extensao>` |
| Perícias | `pericias` | `frontend/public/assets/compendio/pericias/<id-da-pericia>.<extensao>` |
| Bestiário | `bestiario` | `frontend/public/assets/compendio/bestiario/<id-da-criatura>.<extensao>` |

Por exemplo, se a chave do item for `adaga-pequena`, salve a arte como:

```text
frontend/public/assets/compendio/itens/adaga-pequena.webp
frontend/public/assets/compendio/itens/adaga-pequena.png
frontend/public/assets/compendio/itens/adaga-pequena.jpg
frontend/public/assets/compendio/itens/adaga-pequena.jpeg
```

O endereço é construído como `/assets/compendio/<colecao>/<id>.<extensao>`. Para identificar a chave correta, consulte o ID no arquivo de dados do catálogo ou na resposta da coleção da API. Se nenhum dos quatro formatos existir, o painel de detalhes informa que a ilustração ainda não foi cadastrada.

As imagens permanecem em `frontend/public/assets/compendio/` no desenvolvimento e no deploy.
