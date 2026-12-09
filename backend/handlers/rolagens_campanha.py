from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse
import json
import secrets

from firebase_admin import auth, firestore

from backend.motor.persistencia import (
    obter_cliente_firestore,
    buscar_campanha,
    buscar_personagem,
)
from backend.motor.catalogo import carregar_catalogo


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

            if acao != "rolar":
                self._responder(400, {"sucesso": False, "erros": ["Ação inválida."]})
                return

            personagem_id = corpo.get("personagem_id")
            pericia_id = corpo.get("pericia_id")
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

            catalogo = carregar_catalogo()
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
