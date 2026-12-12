import { Barcode, seedOf } from "./codes";

type Props = {
  title: string;
  fromName: string;
  toName: string;
  walk: number;
  clock: string;
  code: string;
  torn: boolean;
};

/** Biletul perforat. Cotorul se rupe (torn) când voucherul intră în Vault. */
export function OfferTicket({ title, fromName, toName, walk, clock, code, torn }: Props) {
  return (
    <div className="pa-tkt" data-torn={torn}>
      <div className="pa-tkt__main">
        <span className="pa-pass pa-pass--ink">Ofertă 15 min</span>
        <p className="pa-tkt__deal">{title}</p>
        <div className="pa-tkt__route">
          <span>
            <span className="pa-dot pa-dot--crowd" />
            De la coada {fromName}
          </span>
          <span>
            <span className="pa-dot pa-dot--free-ink" />
            La {toName}, {walk} min
          </span>
        </div>
      </div>
      <div className="pa-tkt__stub">
        <span className="pa-tkt__cd">{clock}</span>
        <Barcode seed={seedOf(code)} className="pa-tkt__bars" />
        <span className="pa-code">{code}</span>
      </div>
    </div>
  );
}
