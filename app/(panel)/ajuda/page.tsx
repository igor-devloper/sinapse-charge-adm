import Link from "next/link";

import { PageHeader, Section } from "../../ui/page-header";

export const metadata = { title: "Ajuda e suporte" };

const steps = [
  ["Cadastre a estação", "Em Carregadores, clique em Novo carregador. Informe nome, local, conectores e tarifa. Não precisa saber o ID do equipamento."],
  ["Cole o endereço no equipamento", "Copie o endereço de pareamento e cole no campo de servidor OCPP do carregador (no app do fabricante ou no menu de configuração). Reinicie o equipamento."],
  ["Aguarde o pareamento", "O carregador se identifica sozinho. O painel mostra fabricante, modelo e firmware assim que ele conecta."],
  ["Imprima o QR code", "Na aba QR code da estação, imprima a etiqueta e cole ao lado do carregador. O motorista escaneia e chega à estação com a sua marca."],
];

const faqs = [
  ["O carregador ficou “Aguardando conexão”.", "Confira se ele tem internet, se o endereço foi salvo sem espaços e se o equipamento foi reiniciado. Em Logs, filtre por Erro e Recusado para ver o motivo."],
  ["Meu equipamento só aceita um endereço com ID.", "Use Avançado no cadastro (ou aba Conexão) para informar o ID exato que o fabricante mostra. Preferimos o endereço de pareamento porque evita divergência de ID."],
  ["Troquei o carregador físico.", "Na aba Conexão da estação, use Trocar equipamento. O histórico de recargas e o QR continuam valendo."],
  ["O endereço de pareamento vazou.", "Na aba Conexão, gere um novo endereço e reconfigure o equipamento. O anterior deixa de funcionar."],
  ["O que significa “Offline”?", "Não recebemos sinal do equipamento nos últimos 5 minutos. Pode ser queda de internet, energia ou reinício."],
];

export default function HelpPage() {
  return (
    <>
      <PageHeader title="Ajuda e suporte" description="Como colocar um carregador no ar e resolver os problemas mais comuns." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Colocar um carregador no ar">
          <ol className="divide-y">
            {steps.map(([title, text], index) => (
              <li key={title} className="flex gap-4 px-5 py-4">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-semibold text-brand-foreground" aria-hidden>{index + 1}</span>
                <div>
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="border-t px-5 py-4 text-sm"><Link href="/carregadores/novo" className="font-medium underline underline-offset-4">Cadastrar um carregador agora</Link></div>
        </Section>
        <Section title="Perguntas frequentes">
          <div className="divide-y">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group px-5 py-4">
                <summary className="cursor-pointer text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">{question}</summary>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </Section>
      </div>
    </>
  );
}
