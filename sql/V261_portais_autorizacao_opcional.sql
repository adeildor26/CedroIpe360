-- V261 | A pedido do Adeildo (28/12/2026): "Quem autorizou" deixa de travar o envio aos portais. O campo continua na ficha.
do $d$ declare o text; n text; begin
 o:=pg_get_functiondef('private.ci360_portal_pendencias(public.imoveis,public.ci360_portais_anuncios)'::regprocedure);
 n:=regexp_replace(o,',\s*case when coalesce\(trim\(a\.autorizacao\),''''\)='''' then ''Autorização da construtora ou do dono'' end\]','  ]');
 if n=o then raise exception 'pendencias nao mudou'; end if; execute n;
end $d$;
