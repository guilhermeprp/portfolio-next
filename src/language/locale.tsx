'use client';

import { createContext, useEffect, useState } from "react";
import { LocaleResources } from "./locale.type";
import { LocalStorage } from "@/data/storage-manage";
import enUs from "@/language/en-us/locale.json";
import ptBr from "@/language/pt-br/locale.json";

const resources = {
	"en-us": enUs satisfies LocaleResources,
	"pt-br": ptBr satisfies LocaleResources
};

type Languages = keyof typeof resources;

export const Locale = createContext({ translate: resources["en-us"], setLanguage: (language: Languages) => { } });

export default function LocaleProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
	const [translate, setTranslate] = useState({} as LocaleResources);

	useEffect(() => {
		getLanguage()
			.then(language => setTranslate(resources[language]))
			.catch(() => setTranslate(resources["en-us"]));
	}, []);

	const setLanguage = (language: Languages = "en-us") => {
		setTranslate(resources[language]);
		storeLanguage(language);
	};

	return (
		<Locale.Provider value={{ translate, setLanguage }}>
			{children}
		</Locale.Provider>
	);
}

function storeLanguage(language: Languages): void {
	LocalStorage.instance.setItem("language", language);
}

function getLanguage(): Promise<Languages> {
	return new Promise(async (resolve, reject) => {
		const language = LocalStorage.instance.getItem("language") as Languages;
		if (language) {
			resolve(language);
		}
		else {
			reject("Language not found.");
		}
	});
}