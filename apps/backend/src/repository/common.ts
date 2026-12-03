import { randomUUID } from 'node:crypto';

import { Offer } from '../domains/Offer';

export const marshalOffer = (offer: Offer) => {
  const { publishedHowLongHours, ...rest } = offer;
  return {
    ...rest,
    id: randomUUID(),
    creationDate: Date.now(),
    analyzed: false,
  };
};

// biome-ignore lint/suspicious/noExplicitAny: raw item
export const unmarshalOffer = (item: any) =>
  new Offer({
    id: item.id,
    title: item.title,
    description: item.description,
    link: item.link,
    location: item.location,
    publishedDate: item.publishedDate,
    publishedMonth: item.publishedMonth,
    creationDate: item.creationDate,
    analyzed: item.analyzed ?? false,
    updateDate: item.updateDate,
    employer: {
      name: item.employer.name,
      linkProfile: item.employer.linkProfile,
    },
    recruiter: item.recruiter && {
      name: item.recruiter.name,
      linkProfile: item.recruiter.linkProfile,
    },
  });
