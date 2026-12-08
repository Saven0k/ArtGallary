


import React, { useState, useEffect, useRef, useCallback, useId } from 'react';
import {
  searchCountries,
  searchCities,
  getCountryByCode,
  getCountryById,
  getCityById,
  type CountrySuggestion,
  type CitySuggestion,
} from '../../../api/location/main.api';
import './LocationSelect.scss';
import { commonTranslations } from '../../../lang';
import { useLanguage } from '../../../hooks/useLanguage';

interface LocationSelectProps {
  countryValue?: string | number;
  cityValue?: number;
  onCountryChange: (iso2: string, name: string, iso2OrId: string | number, countryId: number) => void;
  onCountryClear?: () => void;
  onCityChange: (cityId: number | null, cityName: string) => void;
  isEditing?: boolean;
  lang?: 'ru' | 'en' | 'zh';
}

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export const LocationSelect: React.FC<LocationSelectProps> = ({
  countryValue = '',
  cityValue,
  onCountryChange,
  onCountryClear,
  onCityChange,
  isEditing = true,
  lang: requestedLanguage,
}) => {
  const { language } = useLanguage();
  const fieldId = useId();
  const lang = requestedLanguage ?? language;
  const t = commonTranslations[lang];
  const [countryDisplay, setCountryDisplay] = useState('');
  const [cityDisplay, setCityDisplay] = useState('');
  const [countryQuery, setCountryQuery] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const debouncedCountryQuery = useDebounce(countryQuery, 350);
  const debouncedCityQuery = useDebounce(cityQuery, 350);
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>(String(countryValue || ''));
  const [selectedCityId, setSelectedCityId] = useState<number | null>(cityValue ?? null);
  const [countrySuggestions, setCountrySuggestions] = useState<CountrySuggestion[]>([]);
  const [citySuggestions, setCitySuggestions] = useState<CitySuggestion[]>([]);
  const [countryOpen, setCountryOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const countryRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    let active = true;
    if (!countryValue) {
      setCountryDisplay('');
      setSelectedCountryCode('');
      return;
    }
    const request = typeof countryValue === 'number' ? getCountryById(countryValue, lang) : getCountryByCode(countryValue, lang);
    request.then(country => {
      if (!active) return;
      setCountryDisplay(country?.name || String(countryValue));
      setSelectedCountryCode(country?.iso2 || '');
    });
    return () => { active = false; };
  }, [countryValue, lang]);

  useEffect(() => {
    let active = true;
    if (!cityValue) {
      setCityDisplay('');
      setSelectedCityId(null);
      return;
    }
    getCityById(cityValue, lang).then(city => {
      if (!active) return;
      setCityDisplay(city?.name || '');
      setSelectedCityId(city?.id ?? null);
    });
    return () => { active = false; };
  }, [cityValue, lang]);

  useEffect(() => {
    if (debouncedCountryQuery.length < 2) {
      setCountrySuggestions([]);
      setCountryOpen(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    searchCountries(debouncedCountryQuery, lang).then(results => {
      if (!cancelled) {
        setCountrySuggestions(results);
        setCountryOpen(results.length > 0);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [debouncedCountryQuery, lang]);


  useEffect(() => {
    if (debouncedCityQuery.length < 2) {
      setCitySuggestions([]);
      setCityOpen(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    searchCities(debouncedCityQuery, selectedCountryCode || undefined, lang).then(results => {
      if (!cancelled) {
        setCitySuggestions(results);
        setCityOpen(results.length > 0);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [debouncedCityQuery, selectedCountryCode, lang]);


  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (countryRef.current && !countryRef.current.contains(e.target as Node)) {
        setCountryOpen(false);
        setCountryQuery('');
      }
      if (cityRef.current && !cityRef.current.contains(e.target as Node)) {
        setCityOpen(false);
        setCityQuery('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);


  const handleCountrySelect = useCallback((country: CountrySuggestion) => {
    const name = country.name || country.name_en || country.iso2;
    setCountryDisplay(name);
    setSelectedCountryCode(country.iso2);
    setCountryQuery('');
    setCountryOpen(false);

    onCountryChange(country.iso2, name, country.iso2, country.id);

    setCityDisplay('');
    setSelectedCityId(null);
    setCityQuery('');
    onCityChange(null, '');
  }, [onCountryChange, onCityChange]);

  const handleCitySelect = useCallback((city: CitySuggestion) => {
    const name = city.name || city.name_en || city.id.toString();
    setCityDisplay(name);
    setSelectedCityId(city.id);
    setCityQuery('');
    setCityOpen(false);

    onCityChange(city.id, name);
  }, [onCityChange]);


  if (!isEditing) {
    return (
      <div className="location-select location-select--view">
        <div className="location-select__group">
          <label className="location-select__label">{t.country}</label>
          <div className="location-select__value">{countryDisplay || t.notSpecified}</div>
        </div>
        {selectedCountryCode && (
          <div className="location-select__group">
            <label className="location-select__label">{t.city}</label>
            <div className="location-select__value">{cityDisplay || t.notSpecified}</div>
          </div>
        )}
      </div>
    );
  }


  return (
    <div className="location-select">
      <div className="location-select__group" ref={countryRef}>
        <label className="location-select__label" htmlFor={fieldId + '-country'}>{t.country}</label>
        <div className="location-select__input-wrapper">
          <input
            id={fieldId + '-country'}
            type="text"
            className="location-select__input"
            value={countryQuery || countryDisplay}
            onChange={e => {
              const val = e.target.value;
              setCountryQuery(val);
              if (!val) {
                setCountryDisplay('');
                setSelectedCountryCode('');
                setCountryOpen(false);
                setCityDisplay('');
                setSelectedCityId(null);
                setCityQuery('');
                setCityOpen(false);
                onCountryClear?.();
                onCityChange(null, '');
              }
            }}
            onFocus={() => {
              setCountryQuery(countryDisplay);
            }}
            onBlur={() => {
              setTimeout(() => {
                if (!countryOpen) {
                  setCountryDisplay(selectedCountryCode ? countryDisplay : '');
                  setCountryQuery('');
                }
              }, 150);
            }}
            placeholder={t.searchCountry}
            autoComplete="off"
          />
          {loading && <span className="location-select__spinner" aria-hidden="true" />}
        </div>
        {countryOpen && countrySuggestions.length > 0 && (
          <ul className="location-select__dropdown" role="listbox">
            {countrySuggestions.map(item => (
              <li
                key={item.id}
                className="location-select__item"
                role="option"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCountrySelect(item);
                  }
                }}
                onMouseDown={e => {
                  e.preventDefault();
                  handleCountrySelect(item);
                }}
              >
                {item.name || item.name_en || item.iso2}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="location-select__group" ref={cityRef}>
        <label className="location-select__label" htmlFor={fieldId + '-city'}>{t.city}</label>
        <div className="location-select__input-wrapper">
          <input
            id={fieldId + '-city'}
            type="text"
            className={`location-select__input ${!selectedCountryCode ? 'location-select__input--disabled' : ''}`}
            value={cityQuery || cityDisplay}
            onChange={e => {
              const val = e.target.value;
              setCityQuery(val);
              if (!val) {
                setCityDisplay('');
                setSelectedCityId(null);
                setCityOpen(false);
                onCityChange(null, '');
              }
            }}
            onFocus={() => {
              if (!selectedCountryCode) return;
              setCityQuery(cityDisplay);
            }}
            onBlur={() => {
              setTimeout(() => {
                if (!cityOpen) {
                  setCityDisplay(selectedCityId ? cityDisplay : '');
                  setCityQuery('');
                }
              }, 150);
            }}
            placeholder={selectedCountryCode ? t.searchCity : t.selectCountryFirst}
            disabled={!selectedCountryCode}
            autoComplete="off"
          />
          {loading && <span className="location-select__spinner" aria-hidden="true" />}
        </div>
        {cityOpen && citySuggestions.length > 0 && (
          <ul className="location-select__dropdown" role="listbox">
            {citySuggestions.map(item => (
              <li
                key={item.id}
                className="location-select__item"
                role="option"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCitySelect(item);
                  }
                }}
                onMouseDown={e => {
                  e.preventDefault();
                  handleCitySelect(item);
                }}
              >
                <span className="location-select__city-name">{item.name || item.name_en || item.id.toString()}</span>
                {item.region && (
                  <span className="location-select__city-region">{item.region}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
