import { PageHeading } from "@/components/PageHeading";
import { UsuariosPainel } from "@/components/admin/UsuariosPainel";
import { getUsuariosGestao } from "@/lib/data/usuarios";

export default async function UsuariosPage() {
  const usuarios = await getUsuariosGestao();

  return (
    <>
      <PageHeading
        titulo="Usuários"
        descricao="Libere contas novas e bloqueie quem não deve mais acessar."
      />
      <UsuariosPainel usuarios={usuarios} />
    </>
  );
}
