import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { useAppNavigation } from '../../App';

interface LoadingLinkProps extends LinkProps {
  navId?: string;
  loadingText?: string;
  spinnerClassName?: string;
  showSpinner?: boolean;
}

function toPathString(to: LinkProps['to']): string {
  if (typeof to === 'string') return to;
  return `${to.pathname || ''}${to.search || ''}${to.hash || ''}`;
}

export const LoadingLink: React.FC<LoadingLinkProps> = ({
  to,
  navId,
  loadingText: _loadingText,
  spinnerClassName: _spinnerClassName,
  showSpinner: _showSpinner,
  onClick,
  replace,
  state,
  target,
  className = '',
  children,
  ...rest
}) => {
  const { navigatingId, navigateWithLoading } = useAppNavigation();
  const targetPath = toPathString(to);
  const trackingId = navId || targetPath;
  const isLoading = navigatingId === trackingId;

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      target === '_blank' ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }

    event.preventDefault();
    navigateWithLoading(targetPath, { replace, state }, trackingId);
  };

  return (
    <Link
      to={to}
      target={target}
      replace={replace}
      state={state}
      onClick={handleClick}
      aria-busy={isLoading || undefined}
      className={className}
      {...rest}
    >
      {children}
    </Link>
  );
};
