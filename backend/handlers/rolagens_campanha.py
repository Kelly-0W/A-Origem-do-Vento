from http.server import BaseHTTPRequestHandler
import json
import re
import secrets
import unicodedata

from firebase_admin import auth, firestore

from backend.motor.persistencia import (
    obter_cliente_firestore,
    buscar_campanha,
    buscar_personagem,
)
from backend.motor.catalogo import carregar_catalogo


ATRIBUTOS = {
    "for": ("for", "Força"),
    "des": ("des", "Destreza"),
    "con": ("con", "Constituição"),
    "int": ("int", "Inteligência"),
    "sab": ("sab", "Sabedoria"),
    "car": ("car", "Carisma"),
}
LADOS_DADOS_LIVRES = {4, 6, 8, 10, 12, 20, 100}


def _validar_rolagem_livre(lados, quantidade, modificador):
    if type(lados) is not int or lados not in LADOS_DADOS_LIVRES:
        return None
    if type(quantidade) is not int or not 1 <= quantidade <= 20:
        return None
    if type(modificador) is not int or not -1000 <= modificador <= 1000:
        return None
    return {
        "lados": lados,
        "quantidade": quantidade,
        "modificador": modificador,
        "formula": f"{quantidade}d{lados}",
    }


def _normalizar(texto):
    sem_acentos = unicodedata.normalize("NFD", str(texto or ""))
    return "".join(caractere for caractere in sem_acentos if unicodedata.category(caractere) != "Mn").lower()


def _aliases_bonus(catalogo):
    aliases = {}
    for atributo_id, (chave, nome) in ATRIBUTOS.items():
        aliases[_normalizar(atributo_id)] = ("atributo", chave, nome)
        aliases[_normalizar(nome)] = ("atributo", chave, nome)

    for pericia_id, dados in (catalogo.get("pericias") or {}).items():
        nome = dados.get("nome") or pericia_id
        aliases[_normalizar(pericia_id)] = ("pericia", pericia_id, nome)
        aliases[_normalizar(nome)] = ("pericia", pericia_id, nome)
    return aliases


def _padrao_formula(catalogo):
    aliases = sorted(_aliases_bonus(catalogo), key=len, reverse=True)
    alternativas = "|".join(re.escape(alias) for alias in aliases)
    return re.compile(
        rf"(?<![a-z0-9])(?P<formula>\+?\d+d\d+(?:\s*[+-]\s*(?:\d+|{alternativas}))?)(?![a-z0-9])",
        re.IGNORECASE,
    )


def _parsear_formula(formula, catalogo):
    aliases = _aliases_bonus(catalogo)
    alternativas = "|".join(re.escape(alias) for alias in sorted(aliases, key=len, reverse=True))
    correspondencia = re.fullmatch(
        rf"\+?(\d+)d(\d+)(?:\s*([+-])\s*(\d+|{alternativas}))?",
        _normalizar(formula).strip(),
        re.IGNORECASE,
    )
    if not correspondencia:
        return None

    quantidade = int(correspondencia.group(1))
    lados = int(correspondencia.group(2))
    if quantidade < 1 or quantidade > 20 or lados < 2 or lados > 100:
        return None

    valor_fixo = 0
    bonus_texto = correspondencia.group(4)
    sinal = -1 if correspondencia.group(3) == "-" else 1
    bonus_ref = None
    if bonus_texto:
        if bonus_texto.isdigit():
            valor_fixo = sinal * int(bonus_texto)
        else:
            bonus_ref = aliases.get(_normalizar(bonus_texto))
            if bonus_ref is None:
                return None

    return {
        "quantidade": quantidade,
        "lados": lados,
        "valor_fixo": valor_fixo,
        "bonus_refs": [{"referencia": bonus_ref, "sinal": sinal}] if bonus_ref else [],
    }


def _classificar_formula_textual(texto, inicio, fim):
    separadores_anteriores = list(re.finditer(r"[;.!?\n]", texto[:inicio]))
    inicio_janela = separadores_anteriores[-1].end() if separadores_anteriores else 0
    separador_seguinte = re.search(r"[;.!?\n]", texto[fim:])
    fim_janela = fim + separador_seguinte.start() if separador_seguinte else len(texto)
    janela = texto[inicio_janela:fim_janela]
    if re.search(r"\b(?:sem (?:dizer|indicar|especificar|informar)|nao (?:diz|indica|especifica|informa|define))\b", janela):
        return None
    posicao_formula = inicio - inicio_janela
    marcadores = []
    for tipo, padrao in (
        ("cura", r"cura|curad[oa]s?|recupera(?:r|m)?|restaura(?:r|m)?"),
        ("dano", r"dano|causa(?:r|ndo)?|sofre(?:r)?|ataque"),
    ):
        for correspondencia in re.finditer(padrao, janela):
            distancia = max(
                correspondencia.start() - posicao_formula,
                posicao_formula - correspondencia.end(),
                0,
            )
            marcadores.append((distancia, tipo))

    if not marcadores:
        return None
    marcadores.sort()
    if len(marcadores) > 1 and marcadores[0][0] == marcadores[1][0] and marcadores[0][1] != marcadores[1][1]:
        return None
    return marcadores[0][1]


def _rotulo_formula(formula, parsed, bonus_refs):
    base = f"{parsed['quantidade']}d{parsed['lados']}"
    if parsed["valor_fixo"] > 0:
        base += f"+{parsed['valor_fixo']}"
    elif parsed["valor_fixo"] < 0:
        base += str(parsed["valor_fixo"])
    for referencia, sinal in bonus_refs:
        base += f" {'+' if sinal > 0 else '-'} {referencia[2]}"
    return base


def _opcoes_rolagem_poder(poder, catalogo):
    opcoes = []
    aliases = _aliases_bonus(catalogo)

    for campo in ("dano", "dano_secundario"):
        especificacao = poder.get(campo)
        if not isinstance(especificacao, dict):
            continue
        formula = especificacao.get("dados")
        parsed = _parsear_formula(formula, catalogo)
        if parsed is None:
            continue
        bonus_refs = parsed["bonus_refs"]
        bonus_id = especificacao.get("atributo_bonus")
        if bonus_id:
            referencia = aliases.get(_normalizar(bonus_id))
            if referencia is None:
                continue
            if all(item["referencia"] != referencia for item in bonus_refs):
                bonus_refs.append({"referencia": referencia, "sinal": 1})
        tipo = "cura" if "cura" in _normalizar(especificacao.get("tipo")) else "dano"
        opcoes.append({
            "id": campo,
            "tipo": tipo,
            "formula": _rotulo_formula(formula, parsed, [
                (item["referencia"], item["sinal"]) for item in bonus_refs
            ]),
            "parsed": parsed,
            "bonus_refs": bonus_refs,
            "rotulo": "Cura" if tipo == "cura" else ("Dano secundário" if campo == "dano_secundario" else "Dano"),
        })

    padrao = _padrao_formula(catalogo)
    for campo in ("descricao", "efeito"):
        texto = _normalizar(poder.get(campo))
        for indice, correspondencia in enumerate(padrao.finditer(texto)):
            formula = correspondencia.group("formula")
            parsed = _parsear_formula(formula, catalogo)
            tipo = _classificar_formula_textual(texto, correspondencia.start("formula"), correspondencia.end("formula"))
            if parsed is None or tipo is None:
                continue
            bonus_refs = parsed["bonus_refs"]
            opcoes.append({
                "id": f"{campo}_{indice}",
                "tipo": tipo,
                "formula": _rotulo_formula(formula, parsed, [
                    (item["referencia"], item["sinal"]) for item in bonus_refs
                ]),
                "parsed": parsed,
                "bonus_refs": bonus_refs,
                "rotulo": "Cura (descrição)" if tipo == "cura" else "Dano (descrição)",
            })
    return opcoes


def _valor_bonus(referencia, calculado):
    tipo, chave, _ = referencia
    if tipo == "atributo":
        return int((calculado.get("atributos_finais") or {}).get(chave, 0))
    pericia = (calculado.get("pericias") or {}).get(chave)
    if pericia is None:
        raise ValueError("A perícia usada como bônus não existe na ficha.")
    return int(pericia.get("bonus_total") or 0)


def _token_uid(handler):
    token = handler.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    if not token:
        return None
    obter_cliente_firestore()
    return auth.verify_id_token(token).get("uid")


def _eh_membro(campanha, uid):
    return campanha.get("mestre_id") == uid or uid in (campanha.get("jogadores_uids") or [])


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            uid = _token_uid(self)
            if not uid:
                self._responder(401, {"sucesso": False, "erros": ["Faça login novamente para rolar dados."]})
                return

            tamanho = int(self.headers.get("Content-Length", 0))
            corpo = json.loads(self.rfile.read(tamanho) or b"{}")
            acao = corpo.get("acao", "rolar")
            campanha_id = corpo.get("campanha_id")

            if not campanha_id:
                self._responder(400, {"sucesso": False, "erros": ["'campanha_id' é obrigatório."]})
                return

            campanha = buscar_campanha(campanha_id)
            if campanha is None:
                self._responder(404, {"sucesso": False, "erros": ["Campanha não encontrada."]})
                return
            if not _eh_membro(campanha, uid):
                self._responder(403, {"sucesso": False, "erros": ["Você não participa desta campanha."]})
                return

            db = obter_cliente_firestore()
            rolagens = db.collection("campanhas").document(campanha_id).collection("rolagens")

            if acao == "limpar":
                if campanha.get("mestre_id") != uid:
                    self._responder(403, {"sucesso": False, "erros": ["Somente o mestre pode limpar o histórico."]})
                    return
                documentos = list(rolagens.stream())
                for inicio in range(0, len(documentos), 400):
                    batch = db.batch()
                    for documento in documentos[inicio:inicio + 400]:
                        batch.delete(documento.reference)
                    batch.commit()
                self._responder(200, {"sucesso": True, "removidos": len(documentos)})
                return

            if acao == "excluir":
                if campanha.get("mestre_id") != uid:
                    self._responder(403, {"sucesso": False, "erros": ["Somente o mestre pode excluir rolagens."]})
                    return
                rolagem_id = corpo.get("rolagem_id")
                if not rolagem_id:
                    self._responder(400, {"sucesso": False, "erros": ["'rolagem_id' é obrigatório."]})
                    return
                referencia = rolagens.document(rolagem_id)
                if not referencia.get().exists:
                    self._responder(404, {"sucesso": False, "erros": ["Rolagem não encontrada."]})
                    return
                referencia.delete()
                self._responder(200, {"sucesso": True, "rolagem_id": rolagem_id})
                return

            if acao not in {"rolar", "rolar_poder", "rolar_livre"}:
                self._responder(400, {"sucesso": False, "erros": ["Ação inválida."]})
                return

            personagem_id = corpo.get("personagem_id")
            chave_idempotencia = corpo.get("chave_idempotencia")
            personagem = buscar_personagem(personagem_id) if personagem_id else None
            if personagem is None:
                self._responder(404, {"sucesso": False, "erros": ["Personagem não encontrado."]})
                return
            if personagem.get("dono_uid") != uid:
                self._responder(403, {"sucesso": False, "erros": ["Você só pode rolar com personagens próprios."]})
                return
            if campanha_id not in (personagem.get("campanhas_ids") or []):
                self._responder(403, {"sucesso": False, "erros": ["Este personagem não participa da campanha selecionada."]})
                return

            if acao == "rolar_livre":
                parametros = _validar_rolagem_livre(
                    corpo.get("lados"),
                    corpo.get("quantidade"),
                    corpo.get("modificador"),
                )
                if parametros is None:
                    self._responder(400, {
                        "sucesso": False,
                        "erros": ["Escolha um dado válido, quantidade de 1 a 20 e modificador entre -1000 e 1000."],
                    })
                    return

                if chave_idempotencia:
                    existentes = list(rolagens.where("chave_idempotencia", "==", chave_idempotencia).limit(1).stream())
                    if existentes:
                        dados = existentes[0].to_dict()
                        self._responder(200, {"sucesso": True, "duplicada": True, "rolagem": {"id": existentes[0].id, **dados}})
                        return

                valores_dados = [
                    secrets.randbelow(parametros["lados"]) + 1
                    for _ in range(parametros["quantidade"])
                ]
                natural = sum(valores_dados)
                modificador = parametros["modificador"]
                resultado = natural + modificador
                escolhas = personagem.get("escolhas") or {}
                nome_personagem = escolhas.get("nome_personagem") or "Personagem sem nome"
                usuario = db.collection("usuarios").document(uid).get()
                nome_jogador = usuario.to_dict().get("nome") if usuario.exists else None
                dados = {
                    "campanha_id": campanha_id,
                    "personagem_id": personagem_id,
                    "personagem_nome": nome_personagem,
                    "jogador_uid": uid,
                    "jogador_nome": nome_jogador,
                    "tipo_registro": "livre",
                    "pericia_nome": "Rolagem livre",
                    "dado": parametros["formula"],
                    "formula": parametros["formula"],
                    "valores_dados": valores_dados,
                    "natural": natural,
                    "modificador": modificador,
                    "resultado": resultado,
                    "chave_idempotencia": chave_idempotencia,
                    "created_at": firestore.SERVER_TIMESTAMP,
                }
                referencia = rolagens.document()
                referencia.set(dados)
                criado = referencia.get().to_dict()
                criado["id"] = referencia.id
                criado["minimo_visual"] = parametros["quantidade"]
                criado["maximo_visual"] = parametros["quantidade"] * parametros["lados"]
                self._responder(200, {"sucesso": True, "rolagem": criado})
                return

            catalogo = carregar_catalogo()
            if acao == "rolar_poder":
                poder_id = corpo.get("poder_id")
                componente_id = corpo.get("componente_id")
                escolhas = personagem.get("escolhas") or {}
                elemento_id = escolhas.get("elemento_id")
                if not poder_id or poder_id not in (escolhas.get("poderes_escolhidos") or []):
                    self._responder(403, {"sucesso": False, "erros": ["Esse poder não está escolhido nesta ficha."]})
                    return

                elemento = (catalogo.get("elementos") or {}).get(elemento_id) or {}
                poder = (elemento.get("poderes") or {}).get(poder_id)
                if poder is None:
                    self._responder(400, {"sucesso": False, "erros": ["Este poder não possui uma fórmula oficial disponível para rolagem."]})
                    return

                opcoes = _opcoes_rolagem_poder(poder, catalogo)
                opcao = next((item for item in opcoes if item["id"] == componente_id), None)
                if opcao is None:
                    self._responder(400, {"sucesso": False, "erros": ["A fórmula selecionada não é válida para este poder."]})
                    return

                existentes = []
                if chave_idempotencia:
                    existentes = list(rolagens.where("chave_idempotencia", "==", chave_idempotencia).limit(1).stream())
                if existentes:
                    dados = existentes[0].to_dict()
                    self._responder(200, {"sucesso": True, "duplicada": True, "rolagem": {"id": existentes[0].id, **dados}})
                    return

                parsed = opcao["parsed"]
                valores_dados = [
                    secrets.randbelow(parsed["lados"]) + 1
                    for _ in range(parsed["quantidade"])
                ]
                natural = sum(valores_dados)
                modificador = parsed["valor_fixo"]
                for bonus in opcao["bonus_refs"]:
                    modificador += bonus["sinal"] * _valor_bonus(bonus["referencia"], personagem.get("calculado") or {})
                resultado = natural + modificador
                nome_personagem = escolhas.get("nome_personagem") or "Personagem sem nome"
                usuario = db.collection("usuarios").document(uid).get()
                nome_jogador = usuario.to_dict().get("nome") if usuario.exists else None
                dados = {
                    "campanha_id": campanha_id,
                    "personagem_id": personagem_id,
                    "personagem_nome": nome_personagem,
                    "jogador_uid": uid,
                    "jogador_nome": nome_jogador,
                    "tipo_registro": "poder",
                    "tipo_efeito": opcao["tipo"],
                    "poder_id": poder_id,
                    "poder_nome": poder.get("nome") or poder_id,
                    "pericia_nome": poder.get("nome") or poder_id,
                    "dado": opcao["formula"],
                    "formula": opcao["formula"],
                    "valores_dados": valores_dados,
                    "natural": natural,
                    "modificador": modificador,
                    "resultado": resultado,
                    "chave_idempotencia": chave_idempotencia,
                    "created_at": firestore.SERVER_TIMESTAMP,
                }
                referencia = rolagens.document()
                referencia.set(dados)
                criado = referencia.get().to_dict()
                criado["id"] = referencia.id
                criado["minimo_visual"] = parsed["quantidade"]
                criado["maximo_visual"] = parsed["quantidade"] * parsed["lados"]
                self._responder(200, {"sucesso": True, "rolagem": criado})
                return

            pericia_id = corpo.get("pericia_id")
            if pericia_id not in (catalogo.get("pericias") or {}):
                self._responder(400, {"sucesso": False, "erros": ["Perícia inválida."]})
                return

            calculado = personagem.get("calculado") or {}
            dados_pericia = (calculado.get("pericias") or {}).get(pericia_id)
            if dados_pericia is None:
                self._responder(400, {"sucesso": False, "erros": ["A perícia não existe na ficha calculada."]})
                return
            if dados_pericia.get("bloqueada"):
                self._responder(400, {"sucesso": False, "erros": ["Esta perícia exige treinamento e está bloqueada nesta ficha."]})
                return

            if chave_idempotencia:
                existentes = list(rolagens.where("chave_idempotencia", "==", chave_idempotencia).limit(1).stream())
                if existentes:
                    dados = existentes[0].to_dict()
                    self._responder(200, {"sucesso": True, "duplicada": True, "rolagem": {"id": existentes[0].id, **dados}})
                    return

            natural = secrets.randbelow(20) + 1
            modificador = int(dados_pericia.get("bonus_total") or 0)
            final = natural + modificador

            nome_personagem = (personagem.get("escolhas") or {}).get("nome_personagem") or "Personagem sem nome"
            usuario = db.collection("usuarios").document(uid).get()
            nome_jogador = usuario.to_dict().get("nome") if usuario.exists else None

            dados = {
                "campanha_id": campanha_id,
                "personagem_id": personagem_id,
                "personagem_nome": nome_personagem,
                "jogador_uid": uid,
                "jogador_nome": nome_jogador,
                "pericia_id": pericia_id,
                "pericia_nome": (catalogo["pericias"][pericia_id].get("nome") or pericia_id),
                "dado": "D20",
                "natural": natural,
                "modificador": modificador,
                "resultado": final,
                "chave_idempotencia": chave_idempotencia,
                "created_at": firestore.SERVER_TIMESTAMP,
            }
            referencia = rolagens.document()
            referencia.set(dados)
            criado = referencia.get().to_dict()
            criado["id"] = referencia.id
            self._responder(200, {"sucesso": True, "rolagem": criado})

        except auth.InvalidIdTokenError:
            self._responder(401, {"sucesso": False, "erros": ["Sua sessão expirou. Entre novamente."]})
        except Exception as e:
            self._responder(500, {"sucesso": False, "erros": [f"Erro interno no servidor: {str(e)}"]})

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()

    def _responder(self, status_code, resposta):
        corpo = json.dumps(resposta, ensure_ascii=False, default=str).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()
        self.wfile.write(corpo)
