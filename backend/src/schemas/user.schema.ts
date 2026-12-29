import { z } from 'zod';

export const UserRoleSchema = z.enum(['user', 'tester']);
export type UserRole = z.infer<typeof UserRoleSchema>;

// GET /me
export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: UserRoleSchema,
  weeklyGoal: z.number().int().min(1).max(10080).nullable().optional(),
  created_at: z.string().datetime(),
});

export type User = z.infer<typeof UserSchema>;

// weeklyGoal is expressed in minutes. null clears the goal, undefined leaves it untouched.
export const updateUserSchema = z
  .object({
    weeklyGoal: z.number().int().min(1).max(10080).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required',
  });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
