import type { Metadata } from "next";
import Link from "@/components/admin/PanelLink";

import { FoldLine, PersonCell } from "@/components/admin/TableParts";
import { requireAdminPage } from "@/features/admin/auth";
import { normalizeQuery, searchPanel, SEARCH_MIN_LENGTH } from "@/features/admin/search";
import { householdHref, personHref } from "@/lib/admin/cardRules";
import { plural } from "@/lib/admin/overviewRules";

export const metadata: Metadata = { title: "Szukaj" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Results of the search in the header: people by name or e-mail, households by name. */
export default async function AdminSearchPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const query = normalizeQuery((await searchParams).q);
  const result = await searchPanel(query, new Date());
  const tooShort = query.length < SEARCH_MIN_LENGTH;

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Szukaj</h1>
          <p>
            {tooShort
              ? `Wpisz co najmniej ${SEARCH_MIN_LENGTH} znaki: imię, e-mail albo nazwę domu.`
              : `Wyniki dla „${query}”. Konta testowe i Twoje mają etykietę.`}
          </p>
        </div>
      </div>

      {tooShort ? null : (
        <>
          <section aria-labelledby="adm-found-people" className="adm-card adm-results">
            <h2 id="adm-found-people">
              Ludzie: {result.people.length}
            </h2>
            {result.people.length === 0 ? (
              <p className="adm-muted">Nikogo nie znaleziono.</p>
            ) : (
              <div className="adm-scroll-x">
                <table className="adm-table adm-fold" style={{ minWidth: 760 }}>
                  <thead>
                    <tr>
                      <th
                        scope="col"
                        className="adm-fold-main"
                        style={{ width: "34%", paddingLeft: 0 }}
                      >
                        Osoba
                      </th>
                      <th scope="col" className="adm-fold-end" style={{ width: "16%" }}>
                        Ostatnio
                      </th>
                      <th scope="col" className="adm-wide-only" style={{ width: "16%" }}>
                        Telefon
                      </th>
                      <th scope="col" className="adm-wide-only" style={{ width: "24%" }}>
                        Dom
                      </th>
                      <th scope="col" className="num adm-wide-only" style={{ width: "10%" }}>
                        Listy
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.people.map((person) => (
                      <tr key={person.id}>
                        <td className="adm-fold-main" style={{ paddingLeft: 0 }}>
                          <PersonCell
                            name={person.name}
                            meta={person.email}
                            initials={person.initials}
                            tone={person.tone}
                            tag={person.tag}
                            href={personHref(person.id)}
                            fold={[person.device || "nie wiadomo", person.homes]}
                          />
                        </td>
                        <td className="adm-nowrap adm-fold-end">{person.lastSeen}</td>
                        <td className="adm-nowrap adm-secondary adm-wide-only">
                          {person.device || "nie wiadomo"}
                        </td>
                        <td className="adm-secondary adm-wide-only">{person.homes}</td>
                        <td className="num adm-wide-only">{person.lists}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section aria-labelledby="adm-found-homes" className="adm-card adm-results">
            <h2 id="adm-found-homes">Domy: {result.homes.length}</h2>
            {result.homes.length === 0 ? (
              <p className="adm-muted">Żaden dom nie ma takiej nazwy.</p>
            ) : (
              <div className="adm-scroll-x">
                <table className="adm-table adm-fold" style={{ minWidth: 560 }}>
                  <thead>
                    <tr>
                      <th
                        scope="col"
                        className="adm-fold-main"
                        style={{ width: "40%", paddingLeft: 0 }}
                      >
                        Dom
                      </th>
                      <th scope="col" className="num adm-wide-only" style={{ width: "15%" }}>
                        Osoby
                      </th>
                      <th scope="col" className="num adm-wide-only" style={{ width: "15%" }}>
                        Listy
                      </th>
                      <th scope="col" className="adm-fold-end" style={{ width: "30%" }}>
                        Plan
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.homes.map((home) => (
                      <tr key={home.id}>
                        <td className="adm-fold-main" style={{ paddingLeft: 0, fontWeight: 500 }}>
                          <Link href={householdHref(home.id)} className="adm-name-link">
                            {home.name}
                          </Link>
                          <FoldLine
                            parts={[
                              `${home.members} ${plural(home.members, "osoba", "osoby", "osób")}`,
                              `${home.lists} ${plural(home.lists, "lista", "listy", "list")}`,
                            ]}
                          />
                        </td>
                        <td className="num adm-wide-only">{home.members}</td>
                        <td className="num adm-wide-only">{home.lists}</td>
                        <td className="adm-secondary adm-fold-end">{home.premium}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {result.more ? (
            <p className="adm-muted" style={{ paddingLeft: 8 }}>
              Pokazuję pierwsze 25 {plural(25, "wynik", "wyniki", "wyników")} w każdej grupie.
              Wpisz więcej liter, żeby zawęzić.
            </p>
          ) : null}
        </>
      )}
    </>
  );
}
