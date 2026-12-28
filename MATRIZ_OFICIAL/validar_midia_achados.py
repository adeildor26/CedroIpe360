"""Validador de pré-publicação Achados Casa Nova (não publica nem altera preços).
Uso: python validar_midia_achados.py manifesto.json
Teste: python validar_midia_achados.py --self-test
Alimente o manifesto com a oferta vigente e a revisão humana das mídias.
"""
import json
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

# Correspondência oferta -> SKU Magalu conferida na vitrine de 28/12/2026.
SKUS = {
    "6625e0f11b": "231203900", "ad9fcb8fd7": "237756600",
    "40ee6977e9": "238534300", "a51932461d": "237990500",
    "feaaec6bc9": "242042400", "9ca3d694fb": "240304100",
    "e59ae4ca95": "238660700", "37974397e8": "240743000",
    "538a5f29fc": "240580100", "d935accb8e": "238896800",
    "2270a76e12": "241439700",
}
CENAS = ("chamada", "detalhe", "uso", "resultado")
FONTES = {"video_oficial", "foto_oficial", "ia_referencia_real"}


def validar(m, agora=None):
    agora = agora or datetime.now(timezone.utc)
    erros = []
    sku = SKUS.get(m.get("oferta"))
    if not sku or m.get("sku") != sku:
        erros.append("Oferta e SKU devem corresponder à matriz; novos SKUs exigem cadastro.")
    try:
        url = urlsplit(m.get("link_afiliado", ""))
        if url.scheme != "https" or url.hostname != "www.magazinevoce.com.br" or not url.path.startswith("/magazineachadosdoadeildo/") or not sku or sku not in url.path.split("/"):
            erros.append("Link afiliado deve apontar ao SKU da oferta na loja correta.")
    except (TypeError, ValueError):
        erros.append("Link inválido.")
    try:
        if isinstance(m.get("preco_centavos"), bool) or not isinstance(m.get("preco_centavos"), int) or m["preco_centavos"] <= 0 or m.get("condicao") != "Pix":
            raise ValueError()
        hora = datetime.fromisoformat(m["preco_verificado_em"].replace("Z", "+00:00"))
        if hora.tzinfo is None or not timedelta(0) <= agora - hora <= timedelta(hours=24):
            raise ValueError()
    except (TypeError, KeyError, AttributeError, ValueError):
        erros.append("Preço Pix inválido ou não verificado nas últimas 24 h.")
    if m.get("publicidade_afiliada") is not True:
        erros.append("Identifique publicidade e link de afiliado.")
    if m.get("resolucao") != [1080, 1920] or m.get("duracao_s") != 16:
        erros.append("Formato esperado: 1080 x 1920, 16 s.")
    cenas = m.get("cenas")
    if not isinstance(cenas, list) or len(cenas) != 4 or any(not isinstance(c, dict) for c in cenas):
        return erros + ["São necessárias quatro cenas válidas."]
    if tuple(c.get("tipo") for c in cenas) != CENAS:
        erros.append("Ordem: chamada, detalhe, uso, resultado.")
    for i, c in enumerate(cenas, 1):
        fonte = c.get("fonte")
        if fonte not in FONTES or c.get("sku") != sku or not c.get("referencia") or c.get("revisao_visual") is not True:
            erros.append(f"Cena {i}: fonte, SKU, referência e revisão visual obrigatórios.")
        if c.get("uso_autorizado") is not True:
            erros.append(f"Cena {i}: confirmar direito de divulgação.")
        if fonte in {"video_oficial", "foto_oficial"} and c.get("peca_preservada") is not True:
            erros.append(f"Cena {i}: preservar peça oficial; não modificar a arte da Magalu.")
        if fonte == "ia_referencia_real" and (m.get("rotulo_ia") is not True or c.get("sem_funcoes_inventadas") is not True):
            erros.append(f"Cena {i}: rotular IA e revisar fidelidade ao produto.")
    if m.get("apresentador_adulto_ficticio") is not True or m.get("sem_depoimento_falso") is not True:
        erros.append("Apresentação por adulto fictício, sem falso depoimento pessoal.")
    return erros


def self_test():
    from copy import deepcopy
    agora = datetime(2026, 12, 28, 12, tzinfo=timezone.utc)
    exemplo = {
        "oferta": "9ca3d694fb", "sku": "240304100",
        "link_afiliado": "https://www.magazinevoce.com.br/magazineachadosdoadeildo/produto/p/240304100/ep/efso/",
        "preco_centavos": 32900, "condicao": "Pix", "preco_verificado_em": agora.isoformat(),
        "publicidade_afiliada": True, "rotulo_ia": True, "resolucao": [1080, 1920],
        "duracao_s": 16, "apresentador_adulto_ficticio": True, "sem_depoimento_falso": True,
        "cenas": [{"tipo": t, "fonte": "ia_referencia_real", "sku": "240304100",
                   "referencia": "referencia-confirmada", "revisao_visual": True,
                   "uso_autorizado": True, "sem_funcoes_inventadas": True} for t in CENAS]
    }
    assert validar(exemplo, agora) == []
    for campo, valor in [
        ("sku", "outro"), ("link_afiliado", "https://example.org/"),
        ("preco_verificado_em", (agora - timedelta(hours=25)).isoformat()),
        ("publicidade_afiliada", False), ("rotulo_ia", False),
        ("resolucao", [1920, 1080]), ("duracao_s", 12),
        ("apresentador_adulto_ficticio", False), ("sem_depoimento_falso", False),
        ("cenas", []),
    ]:
        teste = deepcopy(exemplo)
        teste[campo] = valor
        assert validar(teste, agora), campo
    for campo, valor in [("sku", "errado"), ("revisao_visual", False),
                         ("uso_autorizado", False), ("sem_funcoes_inventadas", False),
                         ("fonte", "video_oficial")]:
        teste = deepcopy(exemplo)
        teste["cenas"][0][campo] = valor
        assert validar(teste, agora), campo
    print("16 testes de pré-publicação passaram (dados simulados).")


if __name__ == "__main__":
    try:
        if len(sys.argv) == 2 and sys.argv[1] == "--self-test":
            self_test()
        elif len(sys.argv) == 2:
            with open(sys.argv[1], encoding="utf-8") as f:
                manifesto = json.load(f)
            erros = validar(manifesto)
            print(json.dumps({"liberado": not erros, "erros": erros}, ensure_ascii=False))
            sys.exit(bool(erros))
        else:
            sys.exit("Uso: python validar_midia_achados.py <manifesto.json> | --self-test")
    except (OSError, ValueError, AttributeError, TypeError) as erro:
        print(json.dumps({"liberado": False, "erro": str(erro)}, ensure_ascii=False))
        sys.exit(1)
