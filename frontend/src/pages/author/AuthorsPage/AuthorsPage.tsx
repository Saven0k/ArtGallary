import { useState } from "react";
import "./AuthorsPage.scss";
import { useLanguage } from "../../../hooks/useLanguage";
import { authorsTranslations } from "../../../components/shared/Authors/AuthorsList/lang";
import AuthorFilter from "../../../components/shared/Authors/AuthorsList/components/AuthorFilter/AuthorFilter";
import AuthorList from "../../../components/shared/Authors/AuthorsList/AuthorsList";
import Navigation from "../../../components/layout/Navigation/Navigation";

const AuthorsPage = () => {
    const { language } = useLanguage();
    const t = authorsTranslations[language].page;
    const [activeProfessions, setActiveProfessions] = useState<number[]>([]);

    return (
        <main className="authors-page">
            <Navigation />
            <div className="authors-page__container">
                <header className="authors-page__header">
                    <h2 className="authors-page__title">{t.title}</h2>
                </header>

                <div className="authors-page__content">
                    <aside className="authors-page__sidebar">
                        <AuthorFilter
                            activeProfessions={activeProfessions}
                            onChange={setActiveProfessions}
                        />
                    </aside>

                    <section className="authors-page__list">
                        <AuthorList key={activeProfessions.join(',')} professions={activeProfessions} />
                    </section>
                </div>
            </div>
        </main>
    );
};

export default AuthorsPage;
