import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Poder from './PoderDetalhe.jsx'
import './BibliotecaDetalhe.css'

const NOME_ATRIBUTO = { for: 'Força', des: 'Destreza', con: 'Constituição', int: 'Inteligência', sab: 'Sabedoria', car: 'Carisma' }
const EXTENSOES_IMAGEM = ['webp', 'png', 'jpg', 'jpeg']

function fmtMod(valor) {
  if (valor === null || valor === undefined) return null
  return valor > 0 ? `+${valor}` : `${valor}`
}

function Secao({ titulo, children }) {
  return (
    <div className="mb-6">
      <h3 className="font-display text-gold text-xs uppercase tracking-widest mb-2">{titulo}</h3>
      {children}
    </div>
  )
}

function Habilidade({ h }) {
  return (
    <div className="stat-tile">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-sm text-white">{h.nome}</span>
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          {h.inata && (
            <span className="text-[10px] uppercase tracking-widest text-gold border border-gold/40 rounded px-1.5 py-0.5">
              inata
            </span>
          )}
          {h.suprema && (
            <span className="text-[10px] uppercase tracking-widest text-blood-bright border border-blood-bright/40 rounded px-1.5 py-0.5">
              suprema
            </span>
          )}
          {h.grau_ascensao != null && (
            <span className="text-[10px] uppercase tracking-widest text-mist border border-panel-border rounded px-1.5 py-0.5">
              grau {h.grau_ascensao}
            </span>
          )}
          {h.tipo && (
            <span className="text-[10px] uppercase tracking-widest text-mist border border-panel-border rounded px-1.5 py-0.5">
              {h.tipo}
            </span>
          )}
        </div>
      </div>
      <p className="text-xs text-mist leading-relaxed">{h.descricao}</p>
      {h.condicao && <p className="text-[11px] text-gold/80 italic mt-1">{h.condicao}</p>}
    </div>
  )
}

// Manipulação Elemental de uma criatura do bestiário tem EXATAMENTE a
// mesma forma mecânica de um poder elemental de jogador (custo de Arché,
// perícia, alcance, duração, dano, efeito -- ver elementos.json) --
// reaproveita o <Poder> de verdade em vez de duplicar essa renderização,
// só decorando por cima com os 3 metadados que só existem no bestiário
// (inata/suprema/grau de Ascensão) e a condição/gatilho, no mesmo padrão
// visual de badge já usado em <Habilidade> acima.
function PoderCriatura({ h }) {
  const temBadge = h.inata || h.suprema || h.grau_ascensao != null
  return (
    <div>
      {temBadge && (
        <div className="flex items-center gap-1.5 flex-wrap justify-end mb-1">
          {h.inata && (
            <span className="text-[10px] uppercase tracking-widest text-gold border border-gold/40 rounded px-1.5 py-0.5">
              inata
            </span>
          )}
          {h.suprema && (
            <span className="text-[10px] uppercase tracking-widest text-blood-bright border border-blood-bright/40 rounded px-1.5 py-0.5">
              suprema
            </span>
          )}
          {h.grau_ascensao != null && (
            <span className="text-[10px] uppercase tracking-widest text-mist border border-panel-border rounded px-1.5 py-0.5">
              grau {h.grau_ascensao}
            </span>
          )}
        </div>
      )}
      <Poder p={h} />
      {h.condicao && <p className="text-[11px] text-gold/80 italic mt-1 px-1">{h.condicao}</p>}
    </div>
  )
}

function BlocoStatus({ status }) {
  if (!status) return null
  const linhas = [
    ['Vida', status.vida],
    ['Sanidade', status.sanidade],
    ['Arché', status.arche],
    ['Defesa', status.defesa],
  ]
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {linhas.map(([label, s]) =>
        s ? (
          <div key={label} className="stat-tile">
            <span className="text-[10px] uppercase tracking-widest text-mist">{label}</span>
            <span className="text-white font-display">
              {s.base} <span className="text-mist text-xs">+{s.mult_ascensao}×Grau ({NOME_ATRIBUTO[s.atributo] || s.atributo})</span>
            </span>
          </div>
        ) : null
      )}
      {status.deslocamento_m != null && (
        <div className="stat-tile">
          <span className="text-[10px] uppercase tracking-widest text-mist">Deslocamento</span>
          <span className="text-white font-display">{status.deslocamento_m} m</span>
        </div>
      )}
      {status.ataque_desarmado && (
        <div className="stat-tile">
          <span className="text-[10px] uppercase tracking-widest text-mist">Ataque Desarmado</span>
          <span className="text-white font-display">
            {status.ataque_desarmado.dano} ({status.ataque_desarmado.tipo_dano})
          </span>
        </div>
      )}
    </div>
  )
}

function BlocoModificadores({ modificadores_atributo }) {
  if (!modificadores_atributo) return null
  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(modificadores_atributo).map(([attr, valor]) => (
        <span
          key={attr}
          className={`text-xs px-2.5 py-1 rounded-md border ${
            valor > 0
              ? 'border-forest/60 text-white bg-forest-dark/40'
              : valor < 0
              ? 'border-blood-bright/40 text-white bg-blood-dark/30'
              : 'border-panel-border text-mist'
          }`}
        >
          {NOME_ATRIBUTO[attr] || attr}: {fmtMod(valor)}
        </span>
      ))}
    </div>
  )
}

function DetalheRaca({ item }) {
  return (
    <>
      {item.descricao_curta && <p className="text-sm text-mist mb-6">{item.descricao_curta}</p>}

      <Secao titulo="Status Base">
        <BlocoStatus status={item.status} />
      </Secao>

      <Secao titulo="Modificadores de Atributo">
        <BlocoModificadores modificadores_atributo={item.modificadores_atributo} />
      </Secao>

      {Array.isArray(item.habilidades_globais) && item.habilidades_globais.length > 0 && (
        <Secao titulo="Habilidades Globais">
          <div className="grid sm:grid-cols-2 gap-3">
            {item.habilidades_globais.map((h) => (
              <Habilidade key={h.id} h={h} />
            ))}
          </div>
        </Secao>
      )}

      {Array.isArray(item.linhagens) && item.linhagens.length > 0 && (
        <Secao titulo="Linhagens">
          <div className="flex flex-col gap-4">
            {item.linhagens.map((l) => (
              <div key={l.id} className="card-fantasy p-4">
                <div className="font-display text-white mb-1">{l.nome}</div>
                {l.descricao_curta && <p className="text-xs text-mist mb-3">{l.descricao_curta}</p>}
                <div className="mb-3">
                  <BlocoStatus status={l.status} />
                </div>
                <div className="mb-3">
                  <BlocoModificadores modificadores_atributo={l.modificadores_atributo} />
                </div>
                {Array.isArray(item.habilidades_especificas) && (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {item.habilidades_especificas
                      .filter((h) => h.linhagem_id === l.id)
                      .map((h) => (
                        <Habilidade key={h.id} h={h} />
                      ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Secao>
      )}

      {item.sistema_racial_inato && (
        <Secao titulo="Sistema Racial Único">
          <div className="card-fantasy p-4">
            <div className="font-display text-white mb-1">{item.sistema_racial_inato.nome}</div>
            <p className="text-xs text-mist leading-relaxed">{item.sistema_racial_inato.descricao}</p>
          </div>
        </Secao>
      )}
    </>
  )
}

function DetalheClasse({ item }) {
  return (
    <>
      {item.descricao_curta && <p className="text-sm text-mist mb-6">{item.descricao_curta}</p>}

      {item.pericia_treinada_fixa && (
        <Secao titulo="Perícia Treinada Fixa">
          <span className="text-sm text-white capitalize">{item.pericia_treinada_fixa}</span>
        </Secao>
      )}

      {Array.isArray(item.habilidades) && item.habilidades.length > 0 && (
        <Secao titulo={`Habilidades de Classe (${item.qtd_habilidades_iniciais ?? '?'} no Grau 0)`}>
          <div className="grid sm:grid-cols-2 gap-3">
            {item.habilidades.map((h) => (
              <Habilidade key={h.id} h={h} />
            ))}
          </div>
        </Secao>
      )}

      {Array.isArray(item.subclasses) && item.subclasses.length > 0 && (
        <Secao titulo="Subclasses">
          <div className="flex flex-col gap-4">
            {item.subclasses.map((s) => (
              <div key={s.id} className="card-fantasy p-4">
                <div className="font-display text-white mb-1">{s.nome}</div>
                {s.descricao && <p className="text-xs text-mist mb-3">{s.descricao}</p>}
                {Array.isArray(s.habilidades) && (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {s.habilidades.map((h) => (
                      <Habilidade key={h.id} h={h} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Secao>
      )}

      {item.provacoes && (
        <Secao titulo="Provações">
          {['facil', 'medio', 'dificil'].map(
            (grau) =>
              Array.isArray(item.provacoes[grau]) &&
              item.provacoes[grau].length > 0 && (
                <div key={grau} className="mb-3">
                  <span className="text-[10px] uppercase tracking-widest text-mist">{grau}</span>
                  <ul className="list-disc list-inside text-xs text-mist mt-1 space-y-1">
                    {item.provacoes[grau].map((p) => (
                      <li key={p.id}>{p.descricao}</li>
                    ))}
                  </ul>
                </div>
              )
          )}
        </Secao>
      )}
    </>
  )
}

function DetalheOrigem({ item }) {
  return (
    <>
      {item.descricao && <p className="text-sm text-mist mb-6">{item.descricao}</p>}

      {Array.isArray(item.pericias_opcoes) && item.pericias_opcoes.length > 0 && (
        <Secao titulo="Opções de Perícia">
          <div className="flex flex-wrap gap-2">
            {item.pericias_opcoes.map((p) => (
              <span key={p.pericia_id} className="text-xs px-2.5 py-1 rounded-md border border-panel-border text-white capitalize">
                {p.pericia_id}
                {p.nota && <span className="text-mist"> — {p.nota}</span>}
              </span>
            ))}
          </div>
        </Secao>
      )}

      {Array.isArray(item.kit_itens) && item.kit_itens.length > 0 && (
        <Secao titulo="Kit de Itens">
          <ul className="list-disc list-inside text-sm text-mist space-y-1">
            {item.kit_itens.map((k, i) => (
              <li key={i}>
                {k.nome ?? k}
                {k.tipo === 'moeda' && <span className="text-[10px] text-mist"> (moeda — role você mesmo)</span>}
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {item.habilidade_passiva && (
        <Secao titulo="Habilidade Passiva">
          <div className="stat-tile">
            <span className="font-display text-sm text-white">{item.habilidade_passiva.nome}</span>
            <p className="text-xs text-mist leading-relaxed">{item.habilidade_passiva.descricao}</p>
          </div>
        </Secao>
      )}

      {item.rituais && (
        <Secao titulo="Ritual de Ascensão">
          {['facil', 'medio', 'dificil'].map(
            (grau) =>
              item.rituais[grau] && (
                <div key={grau} className="stat-tile mb-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm text-white">{item.rituais[grau].nome}</span>
                    <span className="text-[10px] uppercase tracking-widest text-mist">{grau}</span>
                  </div>
                  <p className="text-xs text-mist leading-relaxed">{item.rituais[grau].descricao}</p>
                </div>
              )
          )}
        </Secao>
      )}
    </>
  )
}

function DetalheElemento({ item }) {
  return (
    <>
      {item.descricao && <p className="text-sm text-mist mb-6">{item.descricao}</p>}

      {Array.isArray(item.submanipulacoes) && item.submanipulacoes.length > 0 && (
        <Secao titulo="Submanipulações">
          <div className="flex flex-wrap gap-2">
            {item.submanipulacoes.map((s) => (
              <span key={s.id} className="text-xs px-2.5 py-1 rounded-md border border-panel-border text-white">
                {s.nome}
              </span>
            ))}
          </div>
        </Secao>
      )}

      {Array.isArray(item.estagios_arche_baixo) && item.estagios_arche_baixo.length > 0 && (
        <Secao titulo="Estágios de Corrosão do Arché">
          <div className="flex flex-col gap-2">
            {item.estagios_arche_baixo.map((e) => (
              <div key={e.estagio} className="stat-tile">
                <span className="text-[10px] uppercase tracking-widest text-mist">
                  Estágio {e.estagio} — abaixo de {e.limiar_pct}%
                </span>
                <p className="text-xs text-mist leading-relaxed">{e.efeito}</p>
              </div>
            ))}
          </div>
        </Secao>
      )}

      {item.poderes && Object.keys(item.poderes).length > 0 && (
        <Secao titulo="Poderes">
          <div className="grid sm:grid-cols-2 gap-3">
            {Object.entries(item.poderes).map(([id, p]) => (
              <Poder key={id} id={id} p={p} />
            ))}
          </div>
        </Secao>
      )}
    </>
  )
}

function DetalheItem({ item }) {
  return (
    <>
      {item.categoria && (
        <span className="inline-block text-[10px] uppercase tracking-widest text-gold border border-panel-border rounded px-2 py-1 mb-4">
          {item.categoria}
        </span>
      )}
      {item.descricao && <p className="text-sm text-mist mb-6">{item.descricao}</p>}

      {item.arma && (
        <Secao titulo="Atributos de Arma">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="stat-tile">
              <span className="text-[10px] uppercase tracking-widest text-mist">Dano</span>
              <span className="text-white font-display">
                {item.arma.dano?.dados} ({item.arma.dano?.tipo_dano})
              </span>
            </div>
            <div className="stat-tile">
              <span className="text-[10px] uppercase tracking-widest text-mist">Empunhadura</span>
              <span className="text-white font-display capitalize">{item.arma.empunhadura?.replace('_', ' ')}</span>
            </div>
            <div className="stat-tile">
              <span className="text-[10px] uppercase tracking-widest text-mist">Alcance</span>
              <span className="text-white font-display">{item.arma.alcance_m} m</span>
            </div>
            {item.arma.minerio && (
              <div className="stat-tile">
                <span className="text-[10px] uppercase tracking-widest text-mist">Minério</span>
                <span className="text-white font-display capitalize">{item.arma.minerio}</span>
              </div>
            )}
          </div>
        </Secao>
      )}

      {item.defesa && (
        <Secao titulo="Atributos de Defesa">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {Object.entries(item.defesa).map(([k, v]) => (
              <div key={k} className="stat-tile">
                <span className="text-[10px] uppercase tracking-widest text-mist capitalize">{k.replace('_', ' ')}</span>
                <span className="text-white font-display">{String(v)}</span>
              </div>
            ))}
          </div>
        </Secao>
      )}

      {item.conteudo && (
        <Secao titulo="Conteúdo">
          <p className="text-sm text-mist">{JSON.stringify(item.conteudo)}</p>
        </Secao>
      )}
    </>
  )
}

function BlocoStatusCriatura({ status }) {
  if (!status) return null
  const basicos = [
    ['Vida', status.vida],
    ['Sanidade', status.sanidade],
    ['Arché', status.arche],
  ]
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {basicos.map(([label, s]) =>
        s ? (
          <div key={label} className="stat-tile">
            <span className="text-[10px] uppercase tracking-widest text-mist">{label}</span>
            <span className="text-white font-display">
              {s.base} <span className="text-mist text-xs">+{s.mult_ascensao}×Grau</span>
            </span>
          </div>
        ) : null
      )}
      {status.defesa && (
        <div className="stat-tile">
          <span className="text-[10px] uppercase tracking-widest text-mist">Defesa</span>
          <span className="text-white font-display">{status.defesa.total ?? status.defesa.base}</span>
          <span className="text-[10px] text-mist leading-snug">
            {status.defesa.base} base
            {status.defesa.bonus_atributo &&
              ` + ${status.defesa.bonus_atributo.valor} (${NOME_ATRIBUTO[status.defesa.bonus_atributo.atributo] || status.defesa.bonus_atributo.atributo})`}
            {status.defesa.bonus_extra &&
              ` + ${status.defesa.bonus_extra.valor} (${status.defesa.bonus_extra.descricao})`}
          </span>
        </div>
      )}
      {status.deslocamento_m != null && (
        <div className="stat-tile">
          <span className="text-[10px] uppercase tracking-widest text-mist">Deslocamento</span>
          <span className="text-white font-display">
            {status.deslocamento_m} m{status.tipo_deslocamento ? ` (${status.tipo_deslocamento})` : ''}
          </span>
        </div>
      )}
    </div>
  )
}

function BlocoAtaques({ ataques }) {
  if (!Array.isArray(ataques) || ataques.length === 0) return null
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {ataques.map((a, i) => (
        <div key={i} className="stat-tile">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm text-white">{a.nome}</span>
            <span className="text-[10px] uppercase tracking-widest text-gold capitalize">{a.pericia}</span>
          </div>
          <span className="text-xs text-mist">
            {a.dano?.dados}{a.dano?.atributo ? ` + ${NOME_ATRIBUTO[a.dano.atributo] || a.dano.atributo}` : ''}
          </span>
          {a.descricao && <p className="text-xs text-mist leading-relaxed mt-1">{a.descricao}</p>}
        </div>
      ))}
    </div>
  )
}

function BlocoProgressao({ dados, variante = 'habilidade' }) {
  if (!dados) return null
  const ItemComponente = variante === 'poder' ? PoderCriatura : Habilidade
  return (
    <div>
      <p className="text-xs text-mist mb-3">
        Começa com {dados.inicial} {dados.inicial === 1 ? 'habilidade' : 'habilidades'}, progride até {dados.maximo_progressao}.
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        {(dados.lista || []).map((h) => (
          <ItemComponente key={h.id} h={h} />
        ))}
      </div>
    </div>
  )
}

const NOME_CATEGORIA_CRIATURA = { comum: 'Comum', monstro: 'Monstro', chefe: 'Chefe' }

function DetalheBestiario({ item }) {
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4">
        {item.categoria && (
          <span className="text-[10px] uppercase tracking-widest text-gold border border-gold/40 rounded px-2 py-1">
            {NOME_CATEGORIA_CRIATURA[item.categoria] || item.categoria}
          </span>
        )}
        {item.elemento && (
          <span className="text-[10px] uppercase tracking-widest text-mist border border-panel-border rounded px-2 py-1 capitalize">
            {item.elemento}
          </span>
        )}
      </div>

      {item.comportamento_e_alvo_prioritario && (
        <Secao titulo="Comportamento e Alvo Prioritário">
          <p className="text-sm text-mist leading-relaxed">{item.comportamento_e_alvo_prioritario}</p>
        </Secao>
      )}

      {item.ponto_fraco && (
        <Secao titulo="Ponto Fraco">
          <p className="text-sm text-mist leading-relaxed">{item.ponto_fraco}</p>
        </Secao>
      )}

      <Secao titulo="Atributos">
        <BlocoModificadores modificadores_atributo={item.atributos} />
      </Secao>

      <Secao titulo="Status">
        <BlocoStatusCriatura status={item.status} />
      </Secao>

      {Array.isArray(item.pericias_treinadas) && item.pericias_treinadas.length > 0 && (
        <Secao titulo="Perícias Treinadas">
          <div className="flex flex-wrap gap-2">
            {item.pericias_treinadas.map((p) => (
              <span key={p} className="text-xs px-2.5 py-1 rounded-md border border-panel-border text-white capitalize">
                {p}
              </span>
            ))}
          </div>
        </Secao>
      )}

      {Array.isArray(item.ataques_basicos) && item.ataques_basicos.length > 0 && (
        <Secao titulo="Ataques Básicos">
          <BlocoAtaques ataques={item.ataques_basicos} />
        </Secao>
      )}

      {item.habilidades && (
        <Secao titulo="Habilidades">
          <BlocoProgressao dados={item.habilidades} />
        </Secao>
      )}

      {item.manipulacao_elemental && (
        <Secao titulo="Manipulação Elemental">
          <BlocoProgressao dados={item.manipulacao_elemental} variante="poder" />
        </Secao>
      )}
    </>
  )
}

function DetalhePericia({ item }) {
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-4">
        {item.atributo && (
          <span className="text-xs px-2.5 py-1 rounded-md border border-panel-border text-white">
            {NOME_ATRIBUTO[item.atributo] || item.atributo}
          </span>
        )}
        <span className="text-xs px-2.5 py-1 rounded-md border border-panel-border text-mist">
          {item.requer_treinamento ? 'Requer treinamento' : 'Uso livre (não treinada)'}
        </span>
      </div>

      {item.descricao && <p className="text-sm text-mist mb-6">{item.descricao}</p>}

      {Array.isArray(item.mini_habilidades) && item.mini_habilidades.length > 0 && (
        <Secao titulo="Mini-habilidades">
          <div className="flex flex-col gap-2">
            {item.mini_habilidades.map((m, i) => (
              <div key={i} className="stat-tile">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm text-white">{m.nome}</span>
                  <span className="text-[10px] uppercase tracking-widest text-gold">CD {m.cd}</span>
                </div>
                <p className="text-xs text-mist leading-relaxed">{m.descricao}</p>
              </div>
            ))}
          </div>
        </Secao>
      )}
    </>
  )
}

const NOME_CATEGORIA_RELIQUIA = { acessorio: 'Acessório', arma: 'Arma', armadura_escudo: 'Armadura/Escudo' }

function NivelForja({ n }) {
  return (
    <div className="stat-tile">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="font-display text-sm text-white">
          {n.titulo || `Nível ${n.numero}`}
          {n.primeiro_despertar && <span className="text-gold text-xs font-normal"> (Primeiro Despertar)</span>}
        </span>
        <span
          className={`text-[10px] uppercase tracking-widest border rounded px-1.5 py-0.5 shrink-0 ${
            n.tipo === 'passiva' ? 'text-mist border-panel-border' : 'text-gold border-gold/40'
          }`}
        >
          {n.tipo} {n.numero}
        </span>
      </div>
      <p className="text-xs text-mist leading-relaxed mt-1">{n.texto}</p>
      {n.irmandade_astral && (
        <p className="text-[11px] text-blood-bright/90 italic mt-1.5 pt-1.5 border-t border-panel-border">
          Irmandade Astral: {n.irmandade_astral}
        </p>
      )}
    </div>
  )
}

function BlocoAcordes({ acordes }) {
  const cordas = acordes.valores_cordas
  return (
    <>
      {acordes.estrutura && (
        <Secao titulo="Estrutura da Forja">
          <p className="text-sm text-mist leading-relaxed">{acordes.estrutura}</p>
        </Secao>
      )}

      <Secao titulo="Os Acordes">
        {acordes.execucao && <p className="text-sm text-mist leading-relaxed mb-2">{acordes.execucao}</p>}
        {acordes.teste_vontade && <p className="text-sm text-mist leading-relaxed mb-2">{acordes.teste_vontade}</p>}
        {cordas && (
          <>
            <p className="text-xs text-mist leading-relaxed mt-3 mb-3">{cordas.texto}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="text-[10px] uppercase tracking-widest text-gold">
                    <th className="py-1.5 pr-3 font-normal">Valor</th>
                    {cordas.graus.map((g) => (
                      <th key={g} className="py-1.5 px-2 font-normal whitespace-nowrap">
                        Grau {g}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cordas.linhas.map((l) => (
                    <tr key={l.id} className="border-t border-panel-border align-top">
                      <td className="py-1.5 pr-3">
                        <span className="font-display text-white">{l.nome}</span>{' '}
                        <span className="text-mist">({l.descricao})</span>
                      </td>
                      {cordas.graus.map((g) => (
                        <td key={g} className="py-1.5 px-2 text-white whitespace-nowrap">
                          {l.valores[String(g)]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Secao>
    </>
  )
}

function DetalheReliquia({ item }) {
  return (
    <>
      {item.epiteto && <p className="text-sm text-mist italic -mt-2 mb-4">{item.epiteto}</p>}
      <div className="flex flex-wrap gap-2 mb-2">
        <span className="text-xs px-2.5 py-1 rounded-md border border-gold/40 text-gold">
          {NOME_CATEGORIA_RELIQUIA[item.categoria] || item.categoria}
        </span>
        {item.recurso_custo && (
          <span className="text-xs px-2.5 py-1 rounded-md border border-panel-border text-mist capitalize">
            Custo: {item.recurso_custo === 'arche' ? 'Arché' : 'Sanidade'}
          </span>
        )}
        {item.recebe_minerio_daiita && (
          <span className="text-xs px-2.5 py-1 rounded-md border border-panel-border text-mist">
            Daiita fixa (indestrutível) — dano físico / RD física = Grau de Ascensão + 2
          </span>
        )}
        {!item.recebe_minerio_daiita && item.categoria !== 'arma' && item.categoria !== 'armadura_escudo' && (
          <span className="text-xs px-2.5 py-1 rounded-md border border-panel-border text-mist">
            Sem Daiita — Arché Máximo adicional (metade do Grau de Ascensão, mín. +1)
          </span>
        )}
        {item.ponto_forja_gratuito_ao_equipar && (
          <span className="text-xs px-2.5 py-1 rounded-md border border-blood-bright/40 text-blood-bright">
            1 Ponto de Forja grátis ao equipar
          </span>
        )}
      </div>
      {item.categoria_detalhe && <p className="text-[11px] text-mist mb-3 italic">({item.categoria_detalhe})</p>}

      <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-mist mb-4">
        {(item.peso_texto || item.peso_base_kg != null) && (
          <span>Peso: {item.peso_texto || `${item.peso_base_kg} kg`}</span>
        )}
        {item.alcance && <span>Alcance: {item.alcance}</span>}
      </div>
      {item.recurso_custo_nota && <p className="text-[11px] text-mist mb-4">({item.recurso_custo_nota})</p>}

      {item.descricao_forja_zero && (
        <Secao titulo="Forja 0">
          <p className="text-sm text-mist leading-relaxed">{item.descricao_forja_zero}</p>
        </Secao>
      )}

      {item.propriedade_inata && (
        <Secao titulo={item.propriedade_inata.nome}>
          <p className="text-[11px] text-gold/80 italic mb-1">({item.propriedade_inata.gatilho})</p>
          <p className="text-sm text-mist leading-relaxed">{item.propriedade_inata.texto}</p>
        </Secao>
      )}

      {item.irmandade && (
        <Secao titulo={item.irmandade.nome}>
          <p className="text-sm text-mist leading-relaxed border border-blood-bright/30 rounded-md p-3">
            {item.irmandade.texto}
          </p>
        </Secao>
      )}

      {item.regra_habilidades_por_forma && (
        <p className="text-[11px] text-gold/80 italic mb-4 border border-gold/20 rounded-md p-2">
          {item.regra_habilidades_por_forma}
        </p>
      )}

      {item.acordes && <BlocoAcordes acordes={item.acordes} />}

      {(item.vertentes || []).map((v) => (
        <Secao key={v.id} titulo={`${v.nome}${v.subtitulo ? ` — ${v.subtitulo}` : ''}`}>
          <div className="grid sm:grid-cols-2 gap-3">
            {v.niveis.map((n) => (
              <NivelForja key={`${v.id}-${n.numero}`} n={n} />
            ))}
          </div>
        </Secao>
      ))}

      {(item.caminhos || []).map((c) => (
        <Secao key={c.id} titulo={`${c.numero}. ${c.nome} (${c.nome_grafia_original})`}>
          <p className="text-xs text-mist mb-2">Forma: {c.forma}</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {c.habilidades.map((h) => (
              <div key={h.id} className="stat-tile">
                <span className="font-display text-sm text-white">{h.nome}</span>
                <p className="text-xs text-mist leading-relaxed mt-1">{h.texto}</p>
              </div>
            ))}
          </div>
        </Secao>
      ))}

      {Array.isArray(item.marcos_forja) && item.marcos_forja.length > 0 && (
        <Secao titulo="Marcos de Forja">
          <div className="flex flex-col gap-2">
            {item.marcos_forja.map((m) => (
              <div key={m.numero} className="stat-tile">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm text-white">Marco {m.numero}</span>
                  <span className="text-[10px] uppercase tracking-widest text-gold">{m.dificuldade}</span>
                </div>
                <p className="text-xs text-mist leading-relaxed mt-1">{m.texto}</p>
              </div>
            ))}
          </div>
        </Secao>
      )}

      {item.vontade && (
        <Secao titulo={item.vontade.nome}>
          <p className="text-sm text-mist leading-relaxed italic">{item.vontade.texto}</p>
        </Secao>
      )}
    </>
  )
}

const RENDERIZADORES = {
  racas: DetalheRaca,
  classes: DetalheClasse,
  origens: DetalheOrigem,
  elementos: DetalheElemento,
  itens: DetalheItem,
  reliquias: DetalheReliquia,
  pericias: DetalhePericia,
  bestiario: DetalheBestiario,
}

export default function BibliotecaDetalhe({ colecao, id, item, onFechar }) {
  useEffect(() => {
    const aoTeclar = (e) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [onFechar])

  if (!item) return null

  const Renderizador = RENDERIZADORES[colecao]
  const nomeColecao = {
    racas: 'Raça',
    classes: 'Classe',
    origens: 'Origem',
    elementos: 'Poder elemental',
    itens: 'Item',
    reliquias: 'Relíquia',
    pericias: 'Perícia',
    bestiario: 'Bestiário',
  }[colecao] || 'Biblioteca'

  return createPortal(
    <div className="biblioteca-detalhe-fundo" onClick={onFechar}>
      <div
        key={`${colecao}-${id}`}
        className="biblioteca-detalhe-painel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="biblioteca-detalhe-titulo"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onFechar}
          className="biblioteca-detalhe-fechar"
          aria-label="Fechar"
        >
          ×
        </button>

        <div className="biblioteca-detalhe-conteudo">
          <span className="biblioteca-detalhe-tipo">{nomeColecao}</span>
          <h2 id="biblioteca-detalhe-titulo">{item.nome}</h2>
          <ImagemDetalhe key={`${colecao}:${id}`} colecao={colecao} id={id} nome={item.nome} />

          {Renderizador ? <Renderizador item={item} /> : <p>Sem detalhe disponível para esta coleção.</p>}
        </div>
      </div>
    </div>,
    document.body
  )
}

function ImagemDetalhe({ colecao, id, nome }) {
  const [indiceExtensao, setIndiceExtensao] = useState(0)
  const [semImagem, setSemImagem] = useState(false)
  const [proporcaoImagem, setProporcaoImagem] = useState(null)

  function aoFalharCarregamento() {
    if (indiceExtensao < EXTENSOES_IMAGEM.length - 1) {
      setIndiceExtensao((indice) => indice + 1)
    } else {
      setSemImagem(true)
    }
  }

  return (
    <div
      className="biblioteca-detalhe-imagem"
      style={proporcaoImagem ? { aspectRatio: proporcaoImagem, minHeight: 0 } : undefined}
    >
      {!semImagem ? (
        <img
          src={`/assets/compendio/${colecao}/${id}.${EXTENSOES_IMAGEM[indiceExtensao]}`}
          alt={`Ilustração de ${nome}`}
          onLoad={(evento) => {
            const { naturalWidth, naturalHeight } = evento.currentTarget
            if (naturalWidth > 0 && naturalHeight > 0) {
              setProporcaoImagem(`${naturalWidth} / ${naturalHeight}`)
            }
          }}
          onError={aoFalharCarregamento}
        />
      ) : (
        <span>Ilustração não cadastrada</span>
      )}
    </div>
  )
}
