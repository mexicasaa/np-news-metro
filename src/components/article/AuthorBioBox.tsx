import React from 'react';
import { ShieldCheck, ArrowRight, Mail, Twitter, Linkedin } from 'lucide-react';
import { WpAuthor } from '../../types/wordpress';
import { useLanguage } from '../../context/LanguageContext';
import { getAuthorAvatarUrl, handleAvatarError } from '../../utils/imageFallback';
import { getLocalizedAuthor } from '../../data/mockWpData';

interface AuthorBioBoxProps {
  author: WpAuthor;
  onViewAuthorProfile: (authorId: string) => void;
}

export const AuthorBioBox: React.FC<AuthorBioBoxProps> = ({
  author,
  onViewAuthorProfile,
}) => {
  const { isHindi, language } = useLanguage();
  const localizedAuthor = getLocalizedAuthor(author, language);
  const authorSlug = localizedAuthor.slug || localizedAuthor.id.replace(/^author-/, '');
  const authorHref = `/author/${authorSlug}`;

  const twitterHandle = author.social?.twitter?.replace(/^@/, '').trim();
  const linkedinHandle = author.social?.linkedin?.trim();
  const linkedinHref = linkedinHandle
    ? (linkedinHandle.startsWith('http') ? linkedinHandle : `https://www.linkedin.com/in/${linkedinHandle}`)
    : '';
  const contactEmail = author.social?.email?.trim();

  return (
    <div className="my-10 p-6 bg-surface-lowest border border-border-subtle rounded-sm shadow-subtle flex flex-col sm:flex-row gap-5 items-start">
      <a
        href={authorHref}
        onClick={(e) => {
          e.preventDefault();
          onViewAuthorProfile(localizedAuthor.id);
        }}
        className="flex-shrink-0"
      >
        <img
          src={getAuthorAvatarUrl(localizedAuthor.avatar)}
          alt={localizedAuthor.name}
          className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-border-subtle"
          onError={handleAvatarError}
        />
      </a>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span className="text-[10px] uppercase font-bold text-ink-muted tracking-wider">
            {isHindi ? 'लेखक:' : 'Written by'}
          </span>
          <a
            href={authorHref}
            onClick={(e) => {
              e.preventDefault();
              onViewAuthorProfile(localizedAuthor.id);
            }}
            className="font-serif text-lg font-bold text-ink hover:text-primary transition-colors"
          >
            {localizedAuthor.name}
          </a>
          {localizedAuthor.verified && (
            <span title={isHindi ? 'सत्यापित संपादकीय सदस्य' : 'Verified Editorial Staff'}>
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
            </span>
          )}
        </div>

        <p className="text-xs font-semibold text-secondary mb-2">
          {localizedAuthor.role}
        </p>

        <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed mb-4">
          {localizedAuthor.bio}
        </p>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-border-subtle text-xs flex-wrap">
          <div className="flex items-center gap-3 text-ink-muted">
            {twitterHandle && (
              <a
                href={`https://twitter.com/${twitterHandle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 hover:text-primary transition-colors"
              >
                <Twitter className="w-3.5 h-3.5" />
                <span>@{twitterHandle}</span>
              </a>
            )}
            {linkedinHref && (
              <a
                href={linkedinHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 hover:text-primary transition-colors"
              >
                <Linkedin className="w-3.5 h-3.5" />
                <span>LinkedIn</span>
              </a>
            )}
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="hidden sm:flex items-center gap-1 hover:text-primary transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{isHindi ? 'ईमेल भेजें' : 'Email Desk'}</span>
              </a>
            )}
          </div>

          <a
            href={authorHref}
            onClick={(e) => {
              e.preventDefault();
              onViewAuthorProfile(author.id);
            }}
            className="text-primary hover:text-primary-container font-semibold flex items-center gap-1 text-xs group"
          >
            <span>{isHindi ? 'इस लेखक के अन्य लेख' : 'More from this Journalist'}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </a>
        </div>
      </div>
    </div>
  );
};
