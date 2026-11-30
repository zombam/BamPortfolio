import {defineField, defineType} from 'sanity'

export default defineType({
  name: 'fieldOfWork',
  title: 'Field of Work',
  type: 'document',
  description: 'The practice-area categories a project can be tagged with (e.g. "AI & Generative", "Physical Computing"). Add, rename, or delete entries here to change what shows up in a project\'s "Field of work" list and in the filter chips on systems.html — no code changes needed.',
  fields: [
    defineField({
      name: 'title',
      title: 'Name',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
  ],
  preview: {
    select: {title: 'title'},
  },
})
