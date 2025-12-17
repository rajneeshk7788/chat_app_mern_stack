'use client';

import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useRouter } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { Input } from '@/components/Input';
import { Button } from '@/components/Button';
import api from '@/services/api';
import { login } from '@/store/slices/authSlice';

const RegisterSchema = Yup.object().shape({
  username: Yup.string().min(3, 'Too short!').required('Required'),
  email: Yup.string().email('Invalid email').required('Required'),
  password: Yup.string().min(6, 'Too short!').required('Required'),
});

export default function RegisterPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  const mutation = useMutation({
    mutationFn: async (values: any) => {
      const response = await api.post('/auth/register', values);
      return response.data;
    },
    onSuccess: (data) => {
      dispatch(login({ user: data.user, token: data.token }));
      router.push('/');
    },
    onError: (error: any) => {
      console.error('Registration failed:', error);
      alert(error.response?.data?.message || 'Registration failed');
    },
  });

  const formik = useFormik({
    initialValues: {
      username: '',
      email: '',
      password: '',
    },
    validationSchema: RegisterSchema,
    onSubmit: (values) => {
      mutation.mutate(values);
    },
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-gray-900">
            Create your account
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Already have an account?{' '}
            <Link
              href="/login"
              className="font-medium text-blue-600 hover:text-blue-500"
            >
              Sign in
            </Link>
          </p>
        </div>
        <form className="mt-8 space-y-6" onSubmit={formik.handleSubmit}>
          <div className="space-y-4 rounded-md shadow-sm">
            <Input
              id="username"
              type="text"
              label="Username"
              placeholder="Username"
              {...formik.getFieldProps('username')}
              error={formik.touched.username && formik.errors.username ? formik.errors.username : undefined}
            />
            <Input
              id="email"
              type="email"
              label="Email address"
              placeholder="Email"
              {...formik.getFieldProps('email')}
              error={formik.touched.email && formik.errors.email ? formik.errors.email : undefined}
            />
            <Input
              id="password"
              type="password"
              label="Password"
              placeholder="Password"
              {...formik.getFieldProps('password')}
              error={formik.touched.password && formik.errors.password ? formik.errors.password : undefined}
            />
          </div>

          <div>
            <Button
              type="submit"
              className="w-full"
              isLoading={mutation.isPending}
            >
              Register
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
