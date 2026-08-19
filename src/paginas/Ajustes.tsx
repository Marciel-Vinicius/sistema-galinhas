import { useState } from 'react'
import { useDados } from '../lib/dados'
import { useAuth } from '../lib/auth'
import {
  credenciaisFixas,
  lerCredenciais,
  limparCredenciais,
  mensagemErro,
} from '../lib/supabase'
import { exportarJSON, exportarTudo } from '../lib/exportar'
import { dataBR, hojeISO, numero } from '../lib/formato'
import { Aviso, Cabecalho, useConfirmar, useToast } from '../componentes/UI'
import { IconeBaixar, IconeSair, IconeAtualizar } from '../componentes/Icones'

export default function Ajustes() {
  const dados = useDados()
  const { sessao, sair } = useAuth()
  const toast = useToast()
  const { confirmar, elemento: dlgConfirmar } = useConfirmar()
  const [baixando, setBaixando] = useState<'xlsx' | 'json' | null>(null)

  const contagens = [
    ['Lançamentos', dados.lancamentos.length],
    ['Produção de ovos', dados.producao.length],
    ['Lotes', dados.lotes.length],
    ['Clientes', dados.clientes.length],
    ['Produtos de estoque', dados.produtos.length],
    ['Registros de saúde', dados.saude.length],
  ] as const

  async function baixarExcel() {
    setBaixando('xlsx')
    try {
      await exportarTudo({
        lancamentos: dados.lancamentos,
        clientes: dados.clientes,
        lotes: dados.lotes,
        producao: dados.producao,
        produtos: dados.produtos,
        movimentacoes: dados.movimentacoes,
        saude: dados.saude,
      })
      toast.sucesso('Backup em Excel baixado.')
    } catch (e) {
      toast.erro((e as Error).message)
    } finally {
      setBaixando(null)
    }
  }

  function baixarJSON() {
    setBaixando('json')
    try {
      exportarJSON({
        gerado_em: new Date().toISOString(),
        lancamentos: dados.lancamentos,
        clientes: dados.clientes,
        lotes: dados.lotes,
        producao: dados.producao,
        estoque_produtos: dados.produtos,
        estoque_mov: dados.movimentacoes,
        saude: dados.saude,
      })
      toast.sucesso('Backup em JSON baixado.')
    } catch (e) {
      toast.erro((e as Error).message)
    } finally {
      setBaixando(null)
    }
  }

  async function sairConfirmado() {
    const ok = await confirmar('Sair da conta', 'Você precisará entrar de novo com e-mail e senha.', {
      rotuloOk: 'Sair',
    })
    if (!ok) return
    try {
      await sair()
    } catch (e) {
      toast.erro(mensagemErro(e))
    }
  }

  /* Um caractere errado no endereço do Supabase trancava o aplicativo para
     sempre: a tela de configuração só aparece quando NÃO há credencial
     salva, e não havia como apagá-la de dentro do sistema. */
  async function trocarCredenciais() {
    const ok = await confirmar(
      'Trocar as credenciais do banco',
      'O aplicativo volta para a tela de configuração e você digita o endereço e a chave do Supabase de novo. Nenhum dado é apagado do servidor.',
      { rotuloOk: 'Trocar', perigo: true },
    )
    if (!ok) return
    limparCredenciais()
    window.location.reload()
  }

  return (
    <>
      <Cabecalho titulo="Ajustes" />

      {/* ─── Backup ────────────────────────────────────────────────── */}
      <section className="cartao p-4 mb-3">
        <h2 className="font-semibold text-ink mb-1">Backup dos dados</h2>
        <p className="text-sm text-mudo mb-3">
          Seus dados ficam no servidor, mas ter uma cópia sua é sempre bom. Baixe de vez em quando.
        </p>

        <div className="grid gap-2 sm:grid-cols-2">
          <button className="btn btn-primario" onClick={() => void baixarExcel()} disabled={baixando !== null}>
            <IconeBaixar tamanho={17} />
            {baixando === 'xlsx' ? 'Gerando…' : 'Baixar Excel'}
          </button>
          <button className="btn btn-neutro" onClick={baixarJSON} disabled={baixando !== null}>
            <IconeBaixar tamanho={17} />
            {baixando === 'json' ? 'Gerando…' : 'Baixar JSON'}
          </button>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
          {contagens.map(([r, n]) => (
            <div key={r} className="flex justify-between gap-2">
              <dt className="text-mudo truncate">{r}</dt>
              <dd className="text-ink2 tabular shrink-0">{numero(n)}</dd>
            </div>
          ))}
        </dl>

        <p className="text-xs text-mudo mt-3">
          O Excel abre em qualquer planilha, com números somáveis. O JSON serve para restaurar o
          banco se precisar.
        </p>
      </section>

      {/* ─── Conta ─────────────────────────────────────────────────── */}
      <section className="cartao p-4 mb-3">
        <h2 className="font-semibold text-ink mb-3">Conta</h2>
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-mudo">E-mail</dt>
            <dd className="text-ink2 truncate">{sessao?.user.email}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-mudo">Servidor</dt>
            <dd className="text-ink2 truncate text-xs">
              {lerCredenciais().url.replace('https://', '')}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-mudo">Hoje</dt>
            <dd className="text-ink2">{dataBR(hojeISO())}</dd>
          </div>
        </dl>

        <div className="grid gap-2 sm:grid-cols-2 mt-4">
          <button className="btn btn-neutro" onClick={() => void dados.recarregar()}>
            <IconeAtualizar tamanho={16} /> Atualizar dados
          </button>
          <button className="btn btn-perigo" onClick={() => void sairConfirmado()}>
            <IconeSair tamanho={16} /> Sair
          </button>
        </div>

        {credenciaisFixas() ? (
          <p className="text-xs text-mudo mt-3">
            O endereço e a chave vêm do arquivo <code>config.js</code> publicado junto com o site.
            Para trocar, edite esse arquivo na Cloudflare.
          </p>
        ) : (
          <button
            className="mt-3 text-xs text-mudo underline min-h-11"
            onClick={() => void trocarCredenciais()}
          >
            Trocar endereço/chave do Supabase
          </button>
        )}
      </section>

      {/* ─── Instalar ──────────────────────────────────────────────── */}
      <section className="cartao p-4 mb-3">
        <h2 className="font-semibold text-ink mb-2">Instalar no celular</h2>
        <div className="space-y-2 text-sm text-mudo">
          <p>
            <strong className="text-ink2">Android (Chrome):</strong> toque nos três pontinhos e
            escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.
          </p>
          <p>
            <strong className="text-ink2">iPhone (Safari):</strong> toque no ícone de
            compartilhar e escolha “Adicionar à Tela de Início”.
          </p>
          <p>Depois disso ele abre como um aplicativo, sem barra de navegador.</p>
        </div>
      </section>

      <Aviso tom="info">
        Este sistema substitui o programa que rodava no computador. Os dados agora ficam na nuvem e
        podem ser acessados de qualquer aparelho com o mesmo login.
      </Aviso>

      {dlgConfirmar}
      {toast.elemento}
    </>
  )
}
